// Guesses how large a diagram will be, only from its text. The page keeps this space free, so nothing moves when the
// drawing comes. The numbers are the sizes that the library and our layout really give.
import type { GraphSize } from '../types.ts';
import { bodyOf } from './kind.ts';

const connection =
  /\s*(?:<|x|o)?(?:--+|==+|-\.+-?|~~~)(?:[^-=.>|]*?(?:--+|==+|\.+-))?(?:>|x|o)?\s*(?:\|[^|]*\|)?\s*/;

/** The steps of a flowchart and the most nodes in one step, from its connections. */
function stepsOf(lines: readonly string[]): { long: number; wide: number } {
  const next = new Map<string, Set<string>>();
  const ids = new Set<string>();
  const into = new Map<string, number>();
  for (const line of lines.slice(0, 400)) {
    // Texts in brackets and quotes can have each sign in them.
    const bare = line.replaceAll(/"[^"]*"/g, '').replaceAll(/[[({][^\])}]*[\])}]+/g, '');
    const parts = bare.split(connection).map((part) =>
      part
        .split('&')
        .map((id) => /^[\w.-]+/.exec(id.trim())?.[0] ?? '')
        .filter(Boolean),
    );
    if (parts.length < 2) continue;
    for (const [at, from] of parts.entries())
      for (const a of from) {
        ids.add(a);
        for (const b of parts[at + 1] ?? []) {
          ids.add(b);
          const targets = next.get(a) ?? new Set();
          if (a === b || targets.has(b)) continue;
          next.set(a, targets.add(b));
          into.set(b, (into.get(b) ?? 0) + 1);
        }
      }
  }
  // Each node comes one step after the last one that goes to it. What is in a circle has no step.
  let row = [...ids].filter((id) => !into.has(id));
  if (row.length === 0) row = [...ids].slice(0, 1);
  let [long, wide, seen] = [0, 1, 0];
  while (row.length > 0) {
    long += 1;
    wide = Math.max(wide, row.length);
    seen += row.length;
    const after: string[] = [];
    for (const id of row)
      for (const target of next.get(id) ?? []) {
        const rest = (into.get(target) ?? 0) - 1;
        into.set(target, rest);
        if (rest === 0) after.push(target);
      }
    row = after;
  }
  // The nodes in circles need some steps too.
  return { long: long + Math.ceil((ids.size - seen) * 0.6), wide };
}

type Guess = (lines: readonly string[], count: number, down?: boolean) => GraphSize;

const fixed =
  (width: number, height: number): Guess =>
  () => ({ width, height });
/** Lines with one of these words */
const having = (lines: readonly string[], pattern: RegExp): number =>
  lines.filter((line) => pattern.test(line)).length;

/**
 * Boxes with connections that go down, for example classes. `link` finds the two names in a line, and `box` is the
 * height of a box without its lines, with `each` for one line in it.
 */
const boxes =
  (link: RegExp, box: number, each: number, gap: number): Guess =>
  (lines) => {
    const links = lines.flatMap((line) => {
      const { a, b } = link.exec(line)?.groups ?? {};
      return a && b ? [`${a} --> ${b}`] : [];
    });
    // `[*]` is the start or the end of a state.
    const { long, wide } = stepsOf(links.map((line) => line.replaceAll('[*]', 'start')));
    const heads = having(lines, /\{$/);
    const inside = Math.max(0, lines.length - 1 - links.length - heads * 2);
    const one = box + (heads > 0 ? (inside / heads) * each : 0);
    return { width: wide * 190, height: Math.max(1, long) * one + Math.max(0, long - 1) * gap };
  };

const guesses: readonly (readonly [RegExp, Guess])[] = [
  [
    /^(?:flowchart|graph)/i,
    (lines, _, down = false) => {
      const { long, wide } = stepsOf(lines);
      const across = !down && /\b(?:LR|RL)\b/.test(lines[0] ?? '');
      const panels = having(lines, /^subgraph\b/);
      const labels = having(lines, /\|[^|]+\||-- [^->]+ --/) > 0 ? 1 : 0;
      // The size of a step comes from its name, so this takes a name of normal length.
      const [first, second] = across
        ? [long * (128 + labels * 16), wide * 68 - 12 + panels * 24]
        : [wide * 138, long * (76 + labels * 14) - 36 + panels * 24];
      return { width: first + 48, height: second + 48 };
    },
  ],
  [
    /^sequenceDiagram/i,
    (lines) => {
      const names = having(lines, /^(?:participant|actor)\b/) || 3;
      const messages = having(lines, /-+(?:>>?|x|\))/);
      const notes = having(lines, /^note\b/i);
      const blocks = having(lines, /^(?:loop|alt|opt|par|critical|break|else|and)\b/);
      return { width: names * 130, height: 124 + messages * 34 + notes * 44 + blocks * 40 };
    },
  ],
  [
    /^classDiagram/i,
    boxes(/^(?<a>[\w~]+)\s+(?:"[^"]*"\s+)?[<|>*o.()-]{2,}\s*(?:"[^"]*"\s+)?(?<b>[\w~]+)/, 50, 19, 72),
  ],
  [/^erDiagram/i, boxes(/^(?<a>[\w-]+)\s+\S*(?:--|\.\.)\S*\s+(?<b>[\w-]+)/, 48, 26, 90)],
  [
    /^stateDiagram/i,
    (lines, count) => {
      const down = boxes(/^(?<a>\[\*\]|\w+)\s*-->\s*(?<b>\[\*\]|\w+)/, 40, 0, 64)(lines, count);
      const inside = having(lines, /^state\b.*\{$/) * 70 + having(lines, /^note\b/) * 60;
      return lines.some((line) => /^direction (?:LR|RL)$/.test(line))
        ? { width: down.height * 1.2, height: down.width / 2 + 90 + inside }
        : { width: down.width, height: down.height + inside };
    },
  ],
  [/^gantt/i, (lines) => ({ width: 800, height: 72 + having(lines, /:/) * 25 })],
  [/^pie/i, (_, count) => ({ width: 360, height: Math.max(293, 40 + count * 26) })],
  [/^mindmap/i, (_, count) => ({ width: 420, height: Math.max(66, count * 13) })],
  [/^timeline/i, (_, count) => ({ width: count * 196, height: 206 })],
  [/^journey/i, (_, count) => ({ width: count * 156, height: 279 })],
  [
    /^gitGraph/i,
    (lines, count) => ({ width: 100 + count * 32, height: 80 + having(lines, /^branch\b/) * 78 }),
  ],
  [/^quadrantChart/i, fixed(500, 500)],
  [/^xychart/i, fixed(700, 500)],
  [/^sankey/i, fixed(616, 420)],
  [/^radar/i, fixed(419, 384)],
  [/^treemap/i, fixed(656, 416)],
  [/^block/i, (_, count) => ({ width: 320, height: Math.max(61, count * 24) })],
  [/^packet/i, (_, count) => ({ width: 1035, height: 60 + Math.ceil(count / 2) * 50 })],
  [/^kanban/i, (lines, count) => ({ width: having(lines, /^\S/) * 200 + 16, height: 80 + count * 22 })],
  [/^architecture/i, (lines) => ({ width: having(lines, /^service\b/) * 88, height: 180 })],
  [/^requirementDiagram/i, boxes(/^(?<a>\w+)\s+(?:<?-)\s*\w+\s*->?\s*(?<b>\w+)/, 60, 18, 80)],
  [/^(?:wardley|cynefin)/i, fixed(700, 500)],
  [/^treeView/i, (_, count) => ({ width: 300, height: count * 26 })],
  [/^info/i, fixed(100, 37)],
  [/^C4/i, (_, count) => ({ width: 1240, height: 100 + Math.floor(count / 4) * 170 })],
];

/** The lines that draw something */
function linesOf(text: string): string[] {
  return (
    bodyOf(text)
      .split('\n')
      // The start of a line is sufficient, and a search in a very long one needs long.
      .map((line) => line.trim().slice(0, 400))
      .filter((line) => line !== '' && !/^(?:acc|title\b)/.test(line))
  );
}

/** `down` is for a flowchart that the page turns from top to bottom. */
export function guessSize(text: string, down = false): GraphSize {
  const lines = linesOf(text);
  const [head = ''] = lines;
  const found = guesses.find(([pattern]) => pattern.test(head));
  const { width, height } = found?.[1](lines, Math.max(1, lines.length - 1), down) ?? {
    width: 600,
    height: 300,
  };
  return { width: Math.ceil(width), height: Math.ceil(height) };
}
