'use client';

import { createContext, useContext, useMemo, type ReactElement, type ReactNode } from 'react';

/** The texts that the components have of their own. */
export const english = {
  close: 'Close',
  codeBlock: 'Code',
  commands: 'Commands',
  commandsFailed: 'Cannot load commands.',
  commandsLoading: 'Loading commands…',
  copied: 'Copied',
  copy: 'Copy',
  copyFailed: 'Copy failed',
  correctFaults: 'Correct these faults',
  decrease: 'Decrease',
  details: 'Details',
  finish: 'Finish',
  from: 'From',
  image: 'Image',
  increase: 'Increase',
  loading: 'Loading…',
  loadingFailed: 'Loading failed. Open it again to try once more.',
  more: 'more',
  navigation: 'Navigation',
  next: 'Next',
  noCommands: 'No commands found.',
  notice: 'Notice',
  openColorPicker: 'Open the color picker',
  openNavigation: 'Open navigation',
  page: (number: number): string => `Page ${String(number)}`,
  previous: 'Previous',
  recent: 'Recent',
  search: 'Search',
  searchCommands: 'Search commands',
  selectFile: 'Select a file',
  showPassword: 'Show password',
  slide: (number: number): string => `Slide ${String(number)}`,
  to: 'To',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
};

export type Words = typeof english;

const WordsContext = createContext<Words>(english);

export interface TranslationProps {
  /** Your texts. A text that you leave out stays as it is above this part, or in English. */
  words: Partial<Words>;
  children: ReactNode;
}

/** Gives the components below it their texts in a different language. */
export function Translation({ words, children }: TranslationProps): ReactElement {
  const above = useContext(WordsContext);
  const all = useMemo(() => ({ ...above, ...words }), [above, words]);
  return <WordsContext.Provider value={all}>{children}</WordsContext.Provider>;
}

export function useWords(): Words {
  return useContext(WordsContext);
}
