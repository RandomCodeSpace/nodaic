import type { Tone } from '@nodaic/ui';
import type { List, ListItem, Paragraph, PhrasingContent } from 'mdast';
import { wordsIn } from './markdown-seen.ts';

// The forms that assistants write again and again: steps, results, pairs. The text stays as it is, and only its look says more.
// So a form changes no word, and in a language without these words nothing happens.

/**
 * - `steps`: a list with numbers, and each point starts in bold. It becomes rows with a line between them.
 * - `marks`: a list in which each point starts with a sign or a word for its state, for example "✅" or "failed:".
 * - `facts`: a list of "**Name:** value", as two columns.
 * - `changes`: "48 s → 12 s" as a value of such a list.
 * - `lines`: "(+12 −3)" with the colors of added and removed lines.
 * - `results`: "214 passed, 2 failed", with a color for what failed.
 * - `index`: links to the titles, above a long text with four of them or more.
 * - `lead`: a first sentence in bold is a little larger, in a long text. You must switch it on.
 */
export type MarkdownForm = 'steps' | 'marks' | 'facts' | 'changes' | 'lines' | 'results' | 'index' | 'lead';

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
const wordLead = /^([a-z]{2,8}|p[0-3]):(?=\s|$)/i;
const boldLead = /^([a-z]{2,8}|p[0-3])(?::(?=\s|$)|\s[—–](?=\s))/i;
/** A date or a time is an event, and not the name of a fact. */
const startsWithTime = /^\d{1,4}[-:]\d\d/;
const longestName = 40;

const stateOf = (word: string | undefined): State | undefined => {
  const name = word?.toLowerCase() ?? '';
  return Object.hasOwn(words, name) ? words[name] : undefined;
};

/** The state at the start of a point, and how many letters of its first text say it. */
export interface Lead {
  state: State;
  isSign: boolean;
  letters: number;
}

export interface ListForm {
  kind: 'steps' | 'marks' | 'facts';
  /** One for each point of `marks`. The last point of a text that grows can have none yet. */
  leads?: readonly (Lead | undefined)[];
  isSign?: boolean;
}

const textOf = (item: ListItem): readonly PhrasingContent[] => {
  const [first] = item.children;
  return first?.type === 'paragraph' ? first.children : [];
};

function leadOf(item: ListItem): Lead | undefined {
  const [first, next] = textOf(item);
  if (first?.type === 'text') {
    const [sign, mark = ''] = signLead.exec(first.value) ?? [];
    const signed = signs[mark];
    if (sign !== undefined && signed) return { state: signed, isSign: true, letters: sign.length };
    const [word, name] = wordLead.exec(first.value) ?? [];
    const state = stateOf(name);
    return word !== undefined && state ? { state, isSign: false, letters: word.length } : undefined;
  }
  const only = first?.type === 'strong' ? first.children[0] : undefined;
  if (first?.type !== 'strong' || only?.type !== 'text') return undefined;
  const [word, name] = boldLead.exec(only.value) ?? [];
  const state = stateOf(name);
  if (word !== undefined && state) return { state, isSign: false, letters: word.length };
  // "**High**: …"
  const alone = first.children.length === 1 ? stateOf(only.value) : undefined;
  const isNamed = next?.type === 'text' && next.value.startsWith(':');
  return alone && isNamed ? { state: alone, isSign: false, letters: only.value.length } : undefined;
}

const startsBold = (item: ListItem): boolean => textOf(item)[0]?.type === 'strong';

/** "**Name:** value", also with the colon after the bold word */
function isFact(item: ListItem): boolean {
  const [name, next, ...others] = textOf(item);
  if (name?.type !== 'strong') return false;
  const label = wordsIn(name);
  if (label.length > longestName || label.trim().length < 2 || startsWithTime.test(label)) return false;
  const hasValue = next !== undefined || item.children.length > 1;
  if (label.endsWith(':')) return hasValue;
  if (next?.type !== 'text' || !next.value.startsWith(':')) return false;
  return next.value.trim() !== ':' || others.length > 0;
}

/** `isOpen`: the last point is not complete yet, so it cannot say that the list has no form. */
export function formOf(list: List, isOpen: boolean): ListForm | undefined {
  const items = list.children;
  if (items.length < 2 || items.some(({ checked }) => typeof checked === 'boolean')) return undefined;
  const known = isOpen ? items.slice(0, -1) : items;
  const last = items.at(-1);
  if (list.ordered) {
    const isSteps = (list.start ?? 1) === 1 && known.every(startsBold);
    return isSteps && (!isOpen || (last && (startsBold(last) || textOf(last).length === 0)))
      ? { kind: 'steps' }
      : undefined;
  }
  const leads = items.map(leadOf);
  const [first] = leads;
  if (first && leads.every((lead, at) => (lead ? lead.isSign === first.isSign : at >= known.length)))
    return { kind: 'marks', leads, isSign: first.isSign };
  const isTable = known.every(isFact) && (!isOpen || (last && startsBold(last)));
  return isTable ? { kind: 'facts' } : undefined;
}

/** What the first point says about the look of a list, without the parser. It is only for the guess of a height. */
export const looksLikeRows = (source: string): boolean =>
  /^ {0,3}(?:1[.)] +\*\*|[-+*] +(?:[✅✔✓☑❌✖✗✘❎⚠⏭]|(?:\*\*)?(?:passed|failed|critical|high|medium|low|p[0-3])\b))/iu.test(
    source,
  );

/** From this number of points on, a line above them says how many there are of each. */
const countedPoints = 5;

export function countsOf({ leads = [] }: ListForm): readonly (readonly [State, number])[] {
  if (leads.length < countedPoints) return [];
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
