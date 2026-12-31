import { memo, type ReactElement } from 'react';
import type { TextBlock, TextCut, TextFormat } from './text-format.ts';

const Block = memo(function Block({ block }: { block: TextBlock }): ReactElement {
  return <p className="nd-typed nd">{block.text}</p>;
});

/** Lines of a normal text have about so many pixels for each letter, and so many from line to line. */
const letter = 7.4;
const line = 22;

export function guessLines(text: string, width: number): number {
  const most = Math.max(width / letter, 8);
  let lines = 0;
  let from = 0;
  while (from <= text.length) {
    const next = text.indexOf('\n', from);
    const end = next < 0 ? text.length : next;
    lines += Math.max(1, Math.ceil((end - from) / most));
    from = end + 1;
  }
  return lines;
}

function cut(text: string, _growing: boolean, last?: TextCut): TextCut {
  const old = last?.blocks ?? [];
  const blocks = text
    .split(/\n[ \t]*\n\s*/)
    .filter((part) => part !== '')
    .map((part, at) => (old[at]?.text === part ? old[at] : { text: part }));
  return { blocks };
}

/** Words without a form. An empty line makes a new paragraph, and each line break stays. */
export const plainText: TextFormat = {
  cut,
  Block,
  guess: ({ text }, width) => guessLines(text, width) * line + 12,
};
