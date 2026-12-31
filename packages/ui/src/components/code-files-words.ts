import { useMemo } from 'react';
import { countText } from './count-text.ts';
import { countEnglish } from './diff-count-words.ts';
import { findEnglish } from './find-words.ts';
import { useWords, type BaseWords } from './words.tsx';

/** The texts of `CodeFiles` and of a remark on a line. They are not in `words.tsx`, because each component with a text loads that file. */
const english = {
  ...countEnglish,
  ...findEnglish,
  addComment: 'Add',
  codeChange: (at: number, count: number): string => `Change ${countText(at)} of ${countText(count)}`,
  codeCut: 'This file is too large. Only its first part is here.',
  codeEmpty: 'This file is empty.',
  codeGone: (count: number): string =>
    count === 1 ? '1 line removed here' : `${countText(count)} lines removed here`,
  codeLarge: 'This file is large, so its lines do not show.',
  codeMoreLetters: (count: number): string => `${countText(count)} more letters`,
  codeFileReverted: 'You reverted this file',
  codeReverted: 'You reverted this part',
  codeShow: 'Show the lines',
  commentOnLine: (line: number): string => `Comment on line ${String(line)}`,
  commentOnRemovedLine: (line: number): string => `Comment on removed line ${String(line)}`,
  diffAdded: 'Added',
  diffAddedLine: 'added',
  diffBefore: (count: number): string =>
    count === 1 ? '1 unchanged line' : `${countText(count)} unchanged lines`,
  diffBinary: 'This file is not a text, so there are no lines to show.',
  diffChanged: 'Changed',
  diffCut: 'This diff is too large. Only its first part is here.',
  diffCutEnd: 'The diff continues, but the rest is not here.',
  diffFailed: 'The lines did not load.',
  diffLines: (from: number, to: number): string =>
    from === to ? `Line ${String(from)}` : `Lines ${String(from)}–${String(to)}`,
  diffMore: (count: number): string =>
    count === 1 ? 'Show 1 more line' : `Show ${countText(count)} more lines`,
  diffNoNewline: 'No line end at the end of the file',
  diffRemoved: 'Removed',
  diffRemovedLine: 'removed',
  diffRemovedLines: (from: number, to: number): string =>
    from === to ? `Removed line ${String(from)}` : `Removed lines ${String(from)}–${String(to)}`,
  diffRenamed: 'Renamed',
  diffTable: 'Lines',
  diffUnchanged: 'The text did not change.',
  diffWhitespace: 'Only white space changed.',
  edit: 'Edit',
  findInFiles: 'Find in these files',
  editComment: 'Edit the comment',
  removeComment: 'Remove the comment',
  removeShort: 'Remove',
  showAllLines: (count: number): string => `Show all ${countText(count)} lines`,
};

export type CodeFilesWords = typeof english;

export function useCodeFilesWords(): BaseWords & CodeFilesWords {
  const words = useWords();
  return useMemo(() => ({ ...english, ...words }), [words]);
}
