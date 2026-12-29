'use client';

import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';

export interface TranslationProps<Words> {
  /** Your texts. A text that you leave out stays as it is above this part, or in English. */
  words: Partial<Words>;
  children: ReactNode;
}

/** Makes the part that translates the texts of a package, and the hook that reads them. */
export function createWords<Words extends object>(
  english: Words,
): {
  Translation: (props: TranslationProps<Words>) => ReactElement;
  useWords: () => Words;
} {
  const Context = createContext(english);
  function Translation({ words, children }: TranslationProps<Words>): ReactElement {
    const above = useContext(Context);
    const all = useMemo(() => ({ ...above, ...words }), [above, words]);
    return <Context.Provider value={all}>{children}</Context.Provider>;
  }
  function useWords(): Words {
    return useContext(Context);
  }
  return { Translation, useWords };
}
