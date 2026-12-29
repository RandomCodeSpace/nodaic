'use client';

import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';
import { english, type GraphWords } from './words.ts';

const WordsContext = createContext<GraphWords>(english);

export interface GraphTranslationProps {
  /** Your texts. A text that you leave out stays as it is above this part, or in English. */
  words: Partial<GraphWords>;
  children: ReactNode;
}

/** Gives the graphs below it their texts in a different language. */
export function GraphTranslation({ words, children }: GraphTranslationProps): ReactElement {
  const above = useContext(WordsContext);
  const all = useMemo(() => ({ ...above, ...words }), [above, words]);
  return <WordsContext.Provider value={all}>{children}</WordsContext.Provider>;
}

export function useGraphWords(): GraphWords {
  return useContext(WordsContext);
}
