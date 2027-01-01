import type { Nodes, Text } from 'mdast';
import { wordsIn } from './markdown-seen.ts';

// What stands before and after a word in its line, for a rule that needs it: "the job 42" is not "42". It is read only when a
// rule asks, and one time for each line.

declare module 'mdast' {
  interface Text {
    /** A form drew this many letters of the text apart, so they stand before it. */
    from?: number;
  }
}

/** The text without its first letters */
export const textAfter = <One extends Text>(text: One, letters: number): One => ({
  ...text,
  value: text.value.slice(letters),
  from: (text.from ?? 0) + letters,
});

interface Line {
  text: string;
  /** Where each part starts in the text, by its place in the source */
  starts: ReadonlyMap<number, number>;
}

const known = new WeakMap<readonly Nodes[], Line>();

function lineOf(nodes: readonly Nodes[]): Line {
  const old = known.get(nodes);
  if (old) return old;
  const starts = new Map<number, number>();
  let text = '';
  const add = (node: Nodes): void => {
    const at = node.position?.start.offset;
    // An address without brackets starts where its words start.
    if (at !== undefined && !starts.has(at)) starts.set(at, text.length);
    if ('children' in node) for (const child of node.children) add(child);
    else text += wordsIn(node);
  };
  for (const node of nodes) add(node);
  const line = { text, starts };
  known.set(nodes, line);
  return line;
}

/** Where some words of a part start in its line. Nothing for a part that is not from the text. */
function startOf(line: readonly Nodes[], node: Nodes, letters: number): number | undefined {
  const at = node.position?.start.offset;
  const start = at === undefined ? undefined : lineOf(line).starts.get(at);
  return start === undefined ? undefined : start + letters + ('from' in node ? (node.from ?? 0) : 0);
}

/** `letters`: where the words start in the part */
export function wordsBefore(line: readonly Nodes[], node: Nodes, letters: number): string {
  return lineOf(line).text.slice(0, startOf(line, node, letters) ?? 0);
}

export function wordsAfter(line: readonly Nodes[], node: Nodes, letters: number): string {
  const start = startOf(line, node, letters);
  return start === undefined ? '' : lineOf(line).text.slice(start);
}
