import { countText } from './count-text.ts';
import { useWords } from './words.tsx';

/** The texts of the counts of a change. They have a file of their own, because a list of threads shows counts and no code. */
export const countEnglish = {
  diffLinesAdded: (count: number): string => `${countText(count)} added`,
  diffLinesRemoved: (count: number): string => `${countText(count)} removed`,
};

type CountWords = typeof countEnglish;

/** What a screen reader says for the counts of a change, for example "12 added, 3 removed". */
export function useCountWords(): (added: number, removed: number) => string {
  const words: Partial<CountWords> = useWords();
  const { diffLinesAdded, diffLinesRemoved } = { ...countEnglish, ...words };
  return (added, removed) =>
    [added > 0 && diffLinesAdded(added), removed > 0 && diffLinesRemoved(removed)].filter(Boolean).join(', ');
}
