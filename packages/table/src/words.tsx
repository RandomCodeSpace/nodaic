'use client';

import { createWords } from '@nodaic/ui/internal';
import type { AnswerWords } from './answer/words.ts';

/** All words of the table. The numbers come in the form of the locale. */
export interface TableWords {
  search: string;
  filters: string;
  columns: string;
  exportRows: string;
  clearFilters: string;
  clearSelection: string;
  from: string;
  to: string;
  yes: string;
  no: string;
  noValue: string;
  rows: (shown: string, total: string) => string;
  range: (first: string, last: string, total: string) => string;
  selected: (count: string) => string;
  sorted: (columns: string) => string;
  ascending: string;
  descending: string;
  selectAll: string;
  /** The rows of the other pages are on the server. */
  selectPage: string;
  selectRow: (row: string) => string;
  details: string;
  openRow: (row: string) => string;
  actions: string;
  rowActions: (row: string) => string;
  resize: (column: string) => string;
  pages: string;
  pageSize: string;
  previousPage: string;
  nextPage: string;
  loading: string;
  retry: string;
  empty: string;
  noMatch: string;
}

export const tableEnglish: TableWords = {
  search: 'Search the table',
  filters: 'Filters',
  columns: 'Columns',
  exportRows: 'Export CSV',
  clearFilters: 'Clear filters',
  clearSelection: 'Clear selection',
  from: 'From',
  to: 'To',
  yes: 'Yes',
  no: 'No',
  noValue: 'No value',
  rows: (shown, total) =>
    `${shown === total ? '' : `${shown} of `}${total} ${total === '1' ? 'row' : 'rows'}`,
  range: (first, last, total) => `${first}–${last} of ${total}`,
  selected: (count) => `${count} selected`,
  sorted: (columns) => `Sorted by ${columns}`,
  ascending: 'ascending',
  descending: 'descending',
  selectAll: 'Select all rows',
  selectPage: 'Select all rows of this page',
  selectRow: (row) => `Select ${row}`,
  details: 'Details',
  openRow: (row) => `Details of ${row}`,
  actions: 'Actions',
  rowActions: (row) => `Actions for ${row}`,
  resize: (column) => `Width of ${column}`,
  pages: 'Pages',
  pageSize: 'Rows per page',
  previousPage: 'Previous page',
  nextPage: 'Next page',
  loading: 'Loading',
  retry: 'Try again',
  empty: 'Nothing to show.',
  noMatch: 'No row matches.',
};

/** Gives the tables below it their texts in a different language. */
export const { Translation: TableTranslation, useWords: useTableWords } = createWords<
  TableWords & Partial<AnswerWords>
>(tableEnglish);
