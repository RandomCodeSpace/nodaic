import { useMemo } from 'react';
import { useTableWords, type TableWords } from '../words.tsx';

/** The texts of `AnswerTable`. They are not in `words.tsx`, because `DataTable` loads that file and has no use for them. */
const english = {
  /** The button in the head of a column */
  columnOptions: (column: string): string => `Sort and filter: ${column}`,
  textAscending: 'Sort A to Z',
  textDescending: 'Sort Z to A',
  numberAscending: 'Smallest first',
  numberDescending: 'Largest first',
  dateAscending: 'Oldest first',
  dateDescending: 'Newest first',
  originalOrder: 'Original order',
  sort: 'Sort',
  contains: 'Contains',
  filter: 'Filter',
  groupRows: 'Group by this column',
  ungroup: 'Ungroup',
  foldAll: 'Fold all',
  unfoldAll: 'Unfold all',
  copyMarkdown: 'Copy table as Markdown',
  copySheet: 'Copy table for a spreadsheet',
  copied: 'Copied',
  copyFailed: 'The copy did not work.',
  grouped: (column: string): string => `Grouped by ${column}`,
  moreRows: (more: string, total: string): string =>
    `${more} more ${more === '1' ? 'row' : 'rows'} · ${total} total`,
  goToEnd: 'Go to the last row',
  goToStart: 'Go to the first row',
  rowOf: (row: string): string => `Row ${row}`,
  pageOf: (page: string, pages: string): string => `Page ${page} of ${pages}`,
  statePassed: 'Passed',
  stateFailed: 'Failed',
  stateWarning: 'Warning',
  stateSkipped: 'Skipped',
  moreOnPage: (more: string): string => `${more} more on this page`,
};

export type AnswerWords = typeof english;

export function useAnswerWords(): AnswerWords & TableWords {
  const words = useTableWords();
  return useMemo(() => ({ ...english, ...words }), [words]);
}
