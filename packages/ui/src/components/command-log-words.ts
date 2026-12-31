import { useMemo } from 'react';
import { countText } from './count-text.ts';
import { useWords, type BaseWords } from './words.tsx';

/** The texts of `CommandLog`. They are not in `words.tsx`, because each component with a text loads that file. */
const english = {
  /** A screen reader hears it when a command ends. */
  logEnded: (command: string, state: string, result: string): string =>
    [command, state, result].filter(Boolean).join(', '),
  logMoreLetters: (count: number): string => `${countText(count)} more letters`,
  logRuns: 'Running. New lines appear here.',
  logStopped: 'stopped',
};

export type CommandLogWords = typeof english;

export function useCommandLogWords(): BaseWords & CommandLogWords {
  const words = useWords();
  return useMemo(() => ({ ...english, ...words }), [words]);
}
