import { useMemo } from 'react';
import { countText } from './count-text.ts';
import { useWords, type BaseWords } from './words.tsx';

/** The texts of `CodeView`. They are not in `words.tsx`, because each component with a text loads that file. */
const english = {
  codeBinary: 'This file is not a text, so there are no lines to show.',
  codeCut: (count: number): string =>
    count === 1 ? 'Only the first line is here.' : `Only the first ${countText(count)} lines are here.`,
  codeEmpty: 'This file is empty.',
  codeFailed: 'The file did not load.',
  codeGone: (count: number): string =>
    count === 1 ? '1 line removed here' : `${countText(count)} lines removed here`,
  codeLine: (line: number): string => `Line ${String(line)}`,
  codeLineAdded: 'added',
  codeLineRemoved: 'removed',
  codeLines: 'Lines',
  codeMoreLetters: (count: number): string => `${countText(count)} more letters`,
  codeSelected: (first: number, last: number): string =>
    first === last
      ? `Line ${String(first)} is selected`
      : `Lines ${String(first)} to ${String(last)} are selected`,
};

export type CodeWords = typeof english;

export function useCodeWords(): BaseWords & CodeWords {
  const words = useWords();
  return useMemo(() => ({ ...english, ...words }), [words]);
}
