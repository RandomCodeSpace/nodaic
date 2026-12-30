// An assistant often writes a diagram with a small mistake. The official parser refuses these texts too. Each repair
// keeps the number of lines, so that a fault still says the correct line.
import { rgbOf } from '../color.ts';
import { firstWord } from './kind.ts';

/** The marks of a code block, and signs that look correct but are different ones. */
const plainSigns = (text: string): string =>
  text
    .replaceAll(/^[ \t]*```.*$/gm, '')
    .replaceAll(/[“”„‟]/g, '"')
    .replaceAll(/[‘’]/g, "'")
    .replaceAll(/[\u00A0\u2007\u202F]/g, ' ')
    .replaceAll(/[\u200B-\u200D\uFEFF]/g, '')
    .replaceAll(/(\s)(?:—>|–>|→)(?=\s)/g, '$1-->');

const shapes: readonly (readonly [open: string, close: string])[] = [
  ['([', '])'],
  ['[[', ']]'],
  ['[(', ')]'],
  ['((', '))'],
  ['{{', '}}'],
  ['[', ']'],
  ['(', ')'],
  ['{', '}'],
];

/** Puts quotes around the text of a node or a connection that has brackets or other signs of the language in it. */
function quoted(line: string): string {
  // Only a line of a flowchart with a node: a name, and then its bracket.
  let result = '';
  let rest = line.replaceAll(/\|([^|"]*[()[\]{}<>][^|"]*)\|/g, (_, text: string) => `|"${text.trim()}"|`);
  for (;;) {
    const start = /(^|[\s&;>|-])([\w.-]*\w)([[({]{1,2})(?!["[({/\\])/.exec(rest);
    if (!start) return result + rest;
    const from = start.index + start[0].length;
    const shape = shapes.find(([open]) => start[3] === open);
    // The text ends at the last closing bracket before the next connection.
    const next = /\s*(?:<?--|<?==|-\.|~~~|&\s|:::|;\s*$)/.exec(rest.slice(from));
    const part = rest.slice(from, next ? from + next.index : undefined);
    const end = shape ? part.trimEnd().lastIndexOf(shape[1]) : -1;
    if (!shape || end <= 0) {
      result += rest.slice(0, from);
      rest = rest.slice(from);
      continue;
    }
    const text = part.slice(0, end);
    const safe = /[()[\]{}<>"|]/.test(text) ? `"${text.trim().replaceAll('"', '#quot;')}"` : text;
    result += rest.slice(0, from) + safe + shape[1];
    rest = rest.slice(from + end + shape[1].length);
  }
}

const withQuotes = (text: string): string =>
  /^[ \t]*(?:flowchart|graph)\b/m.test(text)
    ? text
        .split('\n')
        .map((line) =>
          // A person does not write a longer line, and the search in it would need long.
          line.length > 4000 || /^[ \t]*(?:subgraph|style|classDef|class|click|linkStyle|%%|end\b)/.test(line)
            ? line
            : quoted(line),
        )
        .join('\n')
    : text;

/** A `;` ends a line of a sequence diagram, also in the middle of a message. */
const withSemicolons = (text: string): string =>
  /^[ \t]*sequenceDiagram\b/m.test(text)
    ? text.replaceAll(/^([^:\n%]*:)(.*)$/gm, (_, start: string, message: string) => {
        const last = message.trimEnd().length - 1;
        return (
          start + message.replaceAll(/(?<!#\w{1,8});/g, (sign, at: number) => (at < last ? '#59;' : sign))
        );
      })
    : text;

// A line that only says how something looks must never stop a drawing. First each of these lines becomes correct, or goes
// away alone. If the text still has a fault, all of them go away.

const noLetters = (text: string): string => text.replaceAll(/[^\n]+/g, '');

/** `fill:rgb(255, 0, 0)` as `fill:#ff0000`. The parser takes the comma for the end. Nothing else with brackets stays. */
function plainStyle(style: string): string | undefined {
  const [, name = '', value = ''] = /^([\w-]+)\s*:\s*(.*)$/.exec(style.trim()) ?? [];
  if (!name || !value) return undefined;
  if (/^[#\w%.\s!-]+$/.test(value)) return `${name}:${value}`;
  const color = rgbOf(value);
  if (!color) return undefined;
  const hex = color.map((part) =>
    Math.round(Math.min(255, Math.max(0, part)))
      .toString(16)
      .padStart(2, '0'),
  );
  return `${name}:#${hex.join('')}`;
}

function plainLook(line: string): string {
  const [, start, styles = ''] =
    /^(\s*(?:(?:style|classDef)\s+[\w.,-]+|linkStyle\s+(?:default|\d+(?:\s*,\s*\d+)*)(?:\s+interpolate\s+\w+)?)\s)(.*)$/.exec(
      line,
    ) ?? [];
  if (start === undefined) return '';
  const good = (styles.match(/(?:\([^()]*\)|[^,;()])+/g) ?? []).flatMap((style) => plainStyle(style) ?? []);
  return good.length > 0 ? start + good.join(',') : '';
}

/** Runs the work for each part that is not in quotes. */
const outside = (text: string, pattern: string, work: (found: string) => string): string =>
  text.replaceAll(new RegExp(`"[^"\\n]*"|${pattern}`, 'gm'), (found) =>
    found.startsWith('"') ? found : work(found),
  );

/** Settings that do not end: all up to the first word of the diagram. */
function withoutOpenSettings(text: string): string {
  const start = text.lastIndexOf('%%{');
  if (start === -1 || text.includes('}%%', start)) return text;
  const rest = text.slice(start);
  const end = rest.search(firstWord);
  return end === -1 ? text : text.slice(0, start) + noLetters(rest.slice(0, end)) + rest.slice(end);
}

const isClassDiagram = (text: string): boolean => /^[ \t]*classDiagram/m.test(text);

function withPlainLooks(text: string): string {
  const looks = withoutOpenSettings(text)
    .replaceAll(/^[ \t]*(?:style|classDef|linkStyle)\b(?![ \t]*(?:[[({@:]|--|==|-\.)).*$/gm, plainLook)
    // A point of a quadrant chart has its color behind it.
    .replaceAll(
      /((?:color|fill|stroke)[ \t]*:[ \t]*(?:rgb|hsl)a?\([^()\n]*\))/g,
      (style) => plainStyle(style) ?? style,
    );
  const classes = isClassDiagram(looks)
    ? looks
    : looks.replaceAll(
        /^[ \t]*class\b(?![ \t]*(?:[[({@:]|--|==|-\.))(?![ \t]+[\w.-]+(?:[ \t]*,[ \t]*[\w.-]+)*[ \t]+[\w,-]+[ \t;]*$).*$/gm,
        '',
      );
  // One class after a node: `A:::x`
  return outside(
    classes,
    ':::(?:[\\w-]+(?:::+[\\w-]*)+|(?![\\w-])[^\\n;&]*?(?=$|[;&{]|<?--|<?==|-\\.|~~~))',
    (found) => /^:::[\w-]+/.exec(found)?.[0] ?? '',
  );
}

/** A shape that Mermaid does not have is a normal box. */
const withPlainShapes = (text: string): string =>
  text.replaceAll(/(@\{[^@}\n]{0,400}?\bshape[ \t]*:[ \t]*)[\w-]+/g, '$1rect');

function withoutLooks(text: string): string {
  // Without an end, the search would go through the complete text for each start.
  const settings = text.includes('}%%') ? /%%\{(?:(?!%%\{)[\s\S])*?\}%%/g : /%%\{.*$/gm;
  const lines = text
    .replaceAll(settings, noLetters)
    .replaceAll(
      isClassDiagram(text)
        ? /^[ \t]*(?:style|classDef|cssClass)[ \t].*$/gm
        : /^[ \t]*(?:style|classDef|linkStyle|class)(?:[ \t].*)?$/gm,
      '',
    );
  return outside(lines, ':::[^\\n;&]*?(?=$|[;&{]|<?--|<?==|-\\.|~~~)', () => '');
}

const repairs = [
  plainSigns,
  withPlainLooks,
  withQuotes,
  withSemicolons,
  withPlainShapes,
  withoutLooks,
] as const;

const lineOf = (error: unknown): number =>
  error instanceof Error && 'line' in error && typeof error.line === 'number' ? error.line : 0;

/**
 * Runs the work with the text, and if that fails, with one repair after the other. If none helps, the fault that is
 * farthest in the text counts: the ones before it are small.
 */
export function withRepairs<Result>(text: string, run: (text: string) => Result): Result {
  let fault: unknown;
  try {
    return run(text);
  } catch (error) {
    fault = error;
  }
  let now = text;
  for (const repair of repairs) {
    const next = repair(now);
    if (next === now) continue;
    now = next;
    try {
      return run(now);
    } catch (error) {
      if (lineOf(error) > lineOf(fault)) fault = error;
    }
  }
  throw fault;
}
