'use client';

import { createWords } from '@nodaic/ui/internal';

/** The texts that `Markdown` has of its own. */
export const markdownEnglish = {
  /** The titles of a quote that starts with a sign such as `[!NOTE]` */
  alerts: { note: 'Note', tip: 'Tip', important: 'Important', warning: 'Warning', caution: 'Caution' },
  backToText: (note: number, mark: number): string =>
    mark === 1
      ? `Back to note ${String(note)} in the text`
      : `Back to mark ${String(mark)} of note ${String(note)}`,
  footnote: (note: number): string => `Note ${String(note)}`,
  footnotes: 'Notes',
  taskDone: 'Done',
  taskOpen: 'Not done',
};

export type MarkdownWords = typeof markdownEnglish;

/** Gives the Markdown below it its texts in a different language. */
export const { Translation: MarkdownTranslation, useWords: useMarkdownWords } = createWords(markdownEnglish);
