import type { Tone } from '@nodaic/ui';
import type { List, ListItem, Nodes, Paragraph, PhrasingContent } from 'mdast';
import { textAfter } from './markdown-around.ts';
import { logLead } from './markdown-runs.ts';
import { wordsIn } from './markdown-seen.ts';

// The forms that assistants write again and again: steps, results, pairs. The text stays as it is, and only its look says more.
// So a form changes no word, and in a language without these words nothing happens.

/**
 * - `steps`: a list with numbers, and each point starts in bold. It becomes rows with a line between them.
 * - `marks`: a list in which each point starts with a sign or a word for its state, for example "✅" or "failed:".
 * - `files`: a list in which each point starts with the path of a file. "(+12 −3)" after it gets a bar.
 * - `letters`: up to eight points that start with "**A.**", "**B.**" and so on.
 * - `facts`: a list of "**Name:** value" or "**Name** — value", as two columns.
 * - `pairs`: the same in paragraphs, or in the lines of one paragraph.
 * - `changes`: "48 s → 12 s" as such a value, with the difference.
 * - `lines`: "(+12 −3)" with the colors of added and removed lines.
 * - `results`: "214 passed, 2 failed", with a color for what failed.
 * - `heads`: "**Verified:**", "**Not tested:**" and so on, directly before a list.
 * - `summary`: "**TL;DR:** …" as the first paragraph of the text.
 * - `points`: paragraphs that start with "**1. Title**", "**2. Title**" and so on, with the blocks below them.
 * - `log`: lines that a command printed, for example a commit in each line, stay lines.
 * - `formulas`: "$$x$$", "\\(x\\)", "\\[x\\]" and a block of code with the language `math`. Without it, they stay a text and code.
 * - `index`: links to the titles, above a long text with four of them or more.
 * - `lead`: a first sentence in bold is a little larger, in a long text. You must switch it on.
 */
export type MarkdownForm =
  | 'steps'
  | 'marks'
  | 'files'
  | 'letters'
  | 'facts'
  | 'pairs'
  | 'changes'
  | 'lines'
  | 'results'
  | 'heads'
  | 'summary'
  | 'points'
  | 'log'
  | 'formulas'
  | 'index'
  | 'lead';

/** `false` for none, or some of them on or off. */
export type MarkdownForms = false | { readonly [Form in MarkdownForm]?: boolean };

export const hasForm = (forms: MarkdownForms | undefined, form: MarkdownForm): boolean =>
  forms !== false && (forms?.[form] ?? form !== 'lead');

export type State = 'failed' | 'warning' | 'skipped' | 'passed' | 'critical' | 'high' | 'medium' | 'low';

/** What needs a look comes first in the count. */
export const states: readonly State[] = [
  'failed',
  'critical',
  'high',
  'warning',
  'medium',
  'low',
  'skipped',
  'passed',
];
export const stateTones: Readonly<Record<State, Tone>> = {
  failed: 'danger',
  critical: 'danger',
  high: 'danger',
  warning: 'warning',
  medium: 'warning',
  low: 'neutral',
  skipped: 'neutral',
  passed: 'success',
};

const signs: Readonly<Record<string, State>> = {
  '✅': 'passed',
  '✔': 'passed',
  '✓': 'passed',
  '☑': 'passed',
  '❌': 'failed',
  '✖': 'failed',
  '✗': 'failed',
  '✘': 'failed',
  '❎': 'failed',
  '⚠': 'warning',
  '⏭': 'skipped',
};
const words: Readonly<Record<string, State>> = {
  passed: 'passed',
  pass: 'passed',
  ok: 'passed',
  done: 'passed',
  fixed: 'passed',
  failed: 'failed',
  fail: 'failed',
  error: 'failed',
  warning: 'warning',
  skipped: 'skipped',
  critical: 'critical',
  high: 'high',
  medium: 'medium',
  low: 'low',
  p0: 'critical',
  p1: 'high',
  p2: 'medium',
  p3: 'low',
};
const signLead = /^([✅✔✓☑❌✖✗✘❎⚠⏭])\uFE0F?(?=\s|$)/u;
/** "failed: …", and in bold also "High — …" */
const wordLead = /^(\p{L}[\p{L}\p{M}' -]{0,23}|p[0-3])\s?:(?=\s|$)/iu;
const boldLead = /^(\p{L}[\p{L}\p{M}' -]{0,23}|p[0-3])(?:\s?:(?=\s|$)|\s[—–](?=\s))/iu;
/** What divides a name in bold from its value: "**Name**: value" and "**Name** — value". A hyphen is a part of a sentence. */
const nameSign = /^(?::|\s{1,3}[—–](?=\s|$))/;

/** Takes the sign after a name from the start of the next words. */
export function withoutSign(nodes: readonly Nodes[]): readonly [sign: string, nodes: readonly Nodes[]] {
  const [next, ...others] = nodes;
  const sign = next?.type === 'text' ? (nameSign.exec(next.value)?.[0] ?? '') : '';
  return next?.type === 'text' && sign !== ''
    ? [sign, [textAfter(next, sign.length), ...others]]
    : ['', nodes];
}

/** A date or a time is an event, and not the name of a fact. */
const startsWithTime = /^\d{1,4}[-:]\d\d/;
const longestName = 40;

type StateWords = Readonly<Record<State, string>>;
type Known = ReadonlyMap<string, State>;
const known = new WeakMap<StateWords, Known>();

/** The English words, and the ones of the translation */
function knownIn(names: StateWords): Known {
  const all =
    known.get(names) ??
    new Map([
      ...Object.entries(words),
      ...states.map((state) => [names[state].toLowerCase(), state] as const),
    ]);
  known.set(names, all);
  return all;
}

const stateOf = (word: string | undefined, all: Known): State | undefined =>
  word === undefined ? undefined : all.get(word.trim().toLowerCase());

/** "high" beside "passed" is not a severity. A warning can be both. */
const severities: ReadonlySet<State> = new Set(['critical', 'high', 'medium', 'low', 'warning']);
const results: ReadonlySet<State> = new Set(['failed', 'warning', 'skipped', 'passed']);
const areOneKind = (leads: readonly (Lead | undefined)[]): boolean =>
  [severities, results].some((kind) => leads.every((lead) => !lead?.state || kind.has(lead.state)));

/** The state at the start of a point, and how many letters of its first text say it. Without a state, it is a letter or a number. */
export interface Lead {
  state?: State;
  isSign: boolean;
  letters: number;
  /** What a person sees in its place */
  shows?: string;
}

export interface ListForm {
  kind: 'steps' | 'marks' | 'files' | 'letters' | 'facts';
  /** One for each point of `marks`. The last point of a text that grows can have none yet. */
  leads?: readonly (Lead | undefined)[];
  isSign?: boolean;
  /** Of `files`: the most lines of one file */
  largest?: number;
  /** From 2 to 5: how many digits the longest number of added and of removed lines has */
  digits?: readonly [added: number, removed: number];
}

const textOf = (item: ListItem): readonly PhrasingContent[] => {
  const [first] = item.children;
  return first?.type === 'paragraph' ? first.children : [];
};

function leadOf(item: ListItem, all: Known): Lead | undefined {
  const [first, next] = textOf(item);
  if (first?.type === 'text') {
    const [sign, mark = ''] = signLead.exec(first.value) ?? [];
    const signed = signs[mark];
    if (sign !== undefined && signed) return { state: signed, isSign: true, letters: sign.length };
    const [word, name] = wordLead.exec(first.value) ?? [];
    const state = stateOf(name, all);
    return word !== undefined && state ? { state, isSign: false, letters: word.length } : undefined;
  }
  const only = first?.type === 'strong' ? first.children[0] : undefined;
  if (first?.type !== 'strong' || only?.type !== 'text') return undefined;
  const [word, name] = boldLead.exec(only.value) ?? [];
  const state = stateOf(name, all);
  if (word !== undefined && state) return { state, isSign: false, letters: word.length };
  // "**High**: …" and "**High** — …"
  const alone = first.children.length === 1 ? stateOf(only.value, all) : undefined;
  const isNamed = next?.type === 'text' && nameSign.test(next.value);
  return alone && isNamed ? { state: alone, isSign: false, letters: only.value.length } : undefined;
}

/** "**A.** One", "**A) One**" and "**A — One**" */
const letterLead = /^([A-H])(?:[.):]|\s*·|\s+[—–]|$)(?=\s|$)/;
const numberLead = /^\d{1,2}\.(?=\s)/;

const boldTextOf = (nodes: readonly PhrasingContent[]): string => {
  const [first] = nodes;
  const only = first?.type === 'strong' ? first.children[0] : undefined;
  return only?.type === 'text' ? only.value : '';
};

const letterOf = (item: ListItem): Lead | undefined => {
  const [all, letter] = letterLead.exec(boldTextOf(textOf(item))) ?? [];
  return all !== undefined && letter !== undefined ? { isSign: false, letters: all.length } : undefined;
};

/** "**1. Title**" */
export function numberOf({ children }: Pick<Paragraph, 'children'>): Lead | undefined {
  const [all] = numberLead.exec(boldTextOf(children)) ?? [];
  return all === undefined
    ? undefined
    : { isSign: false, letters: all.length, shows: all.slice(0, -1).padStart(2, '0') };
}

/** Files without a folder. In a sentence, `a.b` is more often a function or a host. */
const knownFile =
  /^(?:(?:Make|Docker|Gem|Pipe|Proc)file|LICENSE|README|CHANGELOG|\.[a-z][\w-]{1,30}(?:\.\w{1,10})?|[\w@+.-]{1,100}\.(?:[cm]?[jt]sx?|json[5cl]?|ya?ml|toml|lock|mdx?|txt|html?|s?css|less|svg|png|jpe?g|gif|webp|pdf|csv|tsv|sql|sh|bash|zsh|ps1|bat|py|rb|rs|go|mod|sum|java|kts?|swift|c|cc|cpp|h|hpp|cs|php|lua|vue|svelte|xml|ini|cfg|conf|env|proto|graphql|tf|gradle|patch|diff|log))$/;
const place = /(?::\d+(?:[-:]\d+)*|#L\d+(?:-L?\d+)?)$/;

/** `src/app.ts:12`, `docs/` and `go.mod`, but not `/users/:id`, `feat/cache` or `list.add` */
export function isFile(code: string): boolean {
  if (code.length > 300 || /[\s<>"'`()|]|:\/\//.test(code)) return false;
  const path = code.replace(place, '');
  const at = path.lastIndexOf('/');
  if (at === -1) return knownFile.test(path);
  const name = path.slice(at + 1);
  return (
    at > 0 && !path.includes(':') && (name === '' || /[^.]\.\w{1,10}$/.test(name) || knownFile.test(name))
  );
}

const countLead = /^\s*\(\+(\d{1,7})[ ,/]{1,2}[-−–](\d{1,7})\)/;

export interface FileLines {
  added: number;
  removed: number;
  /** How many letters of the text after the path say it */
  letters: number;
}

/** "(+12 −3)" directly after the path */
export function fileLines(item: ListItem): FileLines | undefined {
  const [, next] = textOf(item);
  const [all, added, removed] = (next?.type === 'text' && countLead.exec(next.value)) || [];
  return all === undefined
    ? undefined
    : { added: Number(added), removed: Number(removed), letters: all.length };
}

function startsWithFile(item: ListItem): boolean {
  const [first] = textOf(item);
  return first?.type === 'inlineCode' && (isFile(first.value) || fileLines(item) !== undefined);
}

const startsBold = (item: ListItem): boolean => textOf(item)[0]?.type === 'strong';

/** The value of a name can start with code after a space. */
const hasWords = (nodes: readonly Nodes[]): boolean =>
  nodes.length > 1 || nodes.some((node) => node.type !== 'text' || node.value.trim() !== '');

/** "**Name:** value", also with the colon or a dash after the bold word */
export function isPair([name, ...values]: readonly PhrasingContent[], hasMore = false): boolean {
  if (name?.type !== 'strong') return false;
  const label = wordsIn(name);
  if (label.length > longestName || label.trim().length < 2 || startsWithTime.test(label)) return false;
  if (label.endsWith(':')) return hasMore || hasWords(values);
  const [sign, rest] = withoutSign(values);
  return sign !== '' && hasWords(rest);
}

const isFact = (item: ListItem): boolean => isPair(textOf(item), item.children.length > 1);

/** The lines of a paragraph, which can have a new line in each of its texts. */
export function linesIn(nodes: readonly PhrasingContent[]): readonly (readonly PhrasingContent[])[] {
  const lines: PhrasingContent[][] = [[]];
  for (const node of nodes) {
    if (node.type === 'break') lines.push([]);
    else if (node.type !== 'text') lines.at(-1)?.push(node);
    else {
      let from = 0;
      for (const [at, value] of node.value.split('\n').entries()) {
        if (at > 0) lines.push([]);
        if (value !== '') lines.at(-1)?.push({ ...textAfter(node, from), value });
        from += value.length + 1;
      }
    }
  }
  return lines;
}

/** The lines of `git log --oneline` or `wc -l` in a paragraph. A line can have code in it, but not at its start. */
export function logIn({ children }: Pick<Paragraph, 'children'>): ReturnType<typeof linesIn> | undefined {
  const [first] = children;
  if (first?.type !== 'text' || !logLead.test(first.value)) return undefined;
  const lines = linesIn(children);
  const isLog = lines.every(([start]) => start?.type === 'text' && logLead.test(start.value));
  return isLog && lines.length > 1 ? lines : undefined;
}

const none: ListItem = { type: 'listItem', children: [] };
/** The last point of a text that grows: nothing yet, or the start of a path */
const isFileStart = (item: ListItem): boolean => {
  const [first] = textOf(item);
  return first === undefined || first.type === 'inlineCode';
};

const digitsOf = (value: number): number => Math.min(5, Math.max(2, String(value).length));

/** `isOpen`: the last point is not complete yet, so it cannot say that the list has no form. `names`: the words for the states */
export function formOf(list: List, isOpen: boolean, names: StateWords): ListForm | undefined {
  const items = list.children;
  if (items.length < 2 || items.some(({ checked }) => typeof checked === 'boolean')) return undefined;
  const complete = isOpen ? items.slice(0, -1) : items;
  const last = items.at(-1);
  if (list.ordered) {
    const isSteps = (list.start ?? 1) === 1 && complete.every(startsBold);
    return isSteps && (!isOpen || (last && (startsBold(last) || textOf(last).length === 0)))
      ? { kind: 'steps' }
      : undefined;
  }
  const stateWords = knownIn(names);
  const leads = items.map((item) => leadOf(item, stateWords));
  const [first] = leads;
  const isAlike = leads.every((lead, at) => (lead ? lead.isSign === first?.isSign : at >= complete.length));
  if (first && isAlike && (first.isSign || areOneKind(leads)))
    return { kind: 'marks', leads, isSign: first.isSign };
  if (complete.every(startsWithFile) && (!isOpen || (last && isFileStart(last)))) {
    const lines = items.map(fileLines);
    const most = (read: (one: FileLines) => number): number =>
      lines.reduce((all, one) => Math.max(all, one ? read(one) : 0), 0);
    if (lines.every((one) => one === undefined)) return { kind: 'files' };
    return {
      kind: 'files',
      largest: most(({ added, removed }) => added + removed),
      digits: [digitsOf(most(({ added }) => added)), digitsOf(most(({ removed }) => removed))],
    };
  }
  const letters = items.map(letterOf);
  const isRun = letters.every((lead, at) =>
    lead ? boldTextOf(textOf(items[at] ?? none)).startsWith('ABCDEFGH'[at] ?? '?') : at >= complete.length,
  );
  if (letters[0] && isRun && items.length <= 8) return { kind: 'letters', leads: letters };
  const isTable = complete.every(isFact) && (!isOpen || (last && startsBold(last)));
  return isTable ? { kind: 'facts' } : undefined;
}

/** What the first point says about the look of a list, without the parser. It is only for the guess of a height. */
export const looksLikeRows = (source: string): boolean =>
  /^ {0,3}(?:1[.)] +\*\*|[-+*] +(?:`[^`\s]{0,200}[./][^`\s]{0,200}`|[✅✔✓☑❌✖✗✘❎⚠⏭]|(?:\*\*)?(?:passed|failed|critical|high|medium|low|p[0-3])\b))/iu.test(
    source,
  );

/** From this number of points on, a line above them says how many there are of each. */
const countedPoints = 5;

export function countsOf({ kind, leads = [] }: ListForm): readonly (readonly [State, number])[] {
  if (kind !== 'marks' || leads.length < countedPoints) return [];
  return states
    .map((state) => [state, leads.filter((lead) => lead?.state === state).length] as const)
    .filter(([, count]) => count > 0);
}

/** An amount, for example "14.6 MB" or "-3%" */
const amount = /^[-+−]?\d[\d.,]{0,20}(?:\s?(%|[a-zA-Z]{1,5}))?$/;

/** "48 s → 12 s": the place of the two amounts, if they have the same unit. An arrow between words is a way, and no change. */
export function changeIn(text: string): readonly [from: string, arrow: string, to: string] | undefined {
  if (text.length > 60) return undefined;
  const parts = text.split(/(\s*(?:→|->)\s*)/);
  const [from = '', arrow = '', to = ''] = parts;
  const [one, two] = [amount.exec(from.trim()), amount.exec(to.trim())];
  return parts.length === 3 && one && two && one[1] === two[1] ? [from, arrow, to] : undefined;
}

const numberIn = (text: string): number =>
  Number(/[\d.,]+/.exec(text)?.[0].replaceAll(',', '') ?? NaN) * (/^[-−]/.test(text) ? -1 : 1);

/** The difference of two amounts, for example "−2.5 MB". Nothing if a comma can be a part of the number or not. */
export function differenceOf(from: string, to: string): string | undefined {
  const texts = [from.trim(), to.trim()];
  if (texts.some((text) => /,(?!\d{3}(?:\D|$))|\..*[.,]/.test(text))) return undefined;
  const [before = NaN, after = NaN] = texts.map(numberIn);
  const size = Math.abs(after - before);
  if (!(size > 0)) return undefined;
  const digits = Math.max(...texts.map((text) => /\.(\d+)/.exec(text)?.[1]?.length ?? 0));
  const unit = /\s?(?:%|[a-zA-Z]+)$/.exec(to.trim())?.[0] ?? '';
  return `${after > before ? '+' : '−'}${size.toFixed(Math.min(digits, 20))}${unit}`;
}

export const lineCounts = /\((\+\d{1,7})([ ,/]{1,2})([-−–]\d{1,7})\)/g;

/** Not the number of a thing: "#42 failed", "job 42 failed" */
const result =
  /(?<![#!&\w,.]|\b(?:pipeline|job|issue|build|run|step|test)[ \t])(\d[\d,]{0,12})[ \t\n]{1,2}(passed|failed|skipped|errors?)\b/gi;
export const failures =
  /(?<![#!&\w,.]|\b(?:pipeline|job|issue|build|run|step|test)[ \t])(?=[\d,]{0,12}[1-9])\d[\d,]{0,12}[ \t\n]{1,2}(?:failed|errors?)\b/gi;

/** A sentence with the counts of two kinds is a report of a run. */
export function isReport(paragraph: Pick<Paragraph, 'children'>): boolean {
  if (
    !paragraph.children.some((node) => 'children' in node || (node.type === 'text' && /\d/.test(node.value)))
  )
    return false;
  const kinds = new Set<string>();
  for (const node of paragraph.children)
    if (node.type !== 'inlineCode')
      for (const [, , kind = ''] of wordsIn(node).matchAll(result)) kinds.add(kind.toLowerCase().slice(0, 5));
  return kinds.size > 1;
}
