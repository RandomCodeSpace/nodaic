import { useMemo } from 'react';
import { countText } from './count-text.ts';
import { useWords, type BaseWords } from './words.tsx';

/** The texts of a diff. They are not in `words.tsx`, because each component with a text loads that file. */
const english = {
  addComment: 'Add',
  commentLost: 'This line is not in the diff now.',
  commentOnLine: (line: number): string => `Comment on line ${String(line)}`,
  commentOnRemovedLine: (line: number): string => `Comment on removed line ${String(line)}`,
  diffAdded: 'Added',
  diffAddedLine: 'added',
  diffBefore: (count: number): string =>
    count === 1 ? '1 unchanged line' : `${countText(count)} unchanged lines`,
  diffBinary: 'This file is not a text, so there are no lines to show.',
  diffChange: 'Change',
  diffChanged: 'Changed',
  diffCut: 'This diff is too large. Only its first part is here.',
  diffCutEnd: 'The diff continues, but the rest is not here.',
  diffFailed: 'The diff did not load.',
  diffLines: (from: number, to: number): string =>
    from === to ? `Line ${String(from)}` : `Lines ${String(from)}–${String(to)}`,
  diffLinesAdded: (count: number): string => `${countText(count)} added`,
  diffLinesRemoved: (count: number): string => `${countText(count)} removed`,
  diffNewLine: 'New line',
  diffNoNewline: 'No line end at the end of the file',
  diffOldLine: 'Old line',
  diffRemoved: 'Removed',
  diffRemovedLine: 'removed',
  diffRemovedLines: (from: number, to: number): string =>
    from === to ? `Removed line ${String(from)}` : `Removed lines ${String(from)}–${String(to)}`,
  diffRenamed: 'Renamed',
  diffTable: 'Lines',
  diffText: 'Text',
  diffUnchanged: 'The text did not change.',
  diffWhitespace: 'Only white space changed.',
  done: 'Done',
  editComment: (line: string): string => `Edit the comment: ${line}`,
  removeComment: (line: string): string => `Remove the comment: ${line}`,
  showAllLines: (count: number): string => `Show all ${countText(count)} lines`,
};

export type DiffWords = typeof english;

export function useDiffWords(): BaseWords & DiffWords {
  const words = useWords();
  return useMemo(() => ({ ...english, ...words }), [words]);
}
