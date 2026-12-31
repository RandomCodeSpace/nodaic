'use client';

import { createWords } from '@nodaic/ui/internal';

/** The texts that `Markdown` has of its own. */
export const markdownEnglish = {
  /** The titles of a quote that starts with a sign such as `[!NOTE]` */
  alerts: {
    note: 'Note',
    tip: 'Tip',
    important: 'Important',
    warning: 'Warning',
    caution: 'Caution',
    question: 'Question',
    blocker: 'Blocker',
  },
  backToText: (note: number, mark: number): string =>
    mark === 1
      ? `Back to note ${String(note)} in the text`
      : `Back to mark ${String(mark)} of note ${String(note)}`,
  /** The title of a list with all that a word can mean */
  choices: 'This can be',
  footnote: (note: number): string => `Note ${String(note)}`,
  footnotes: 'Notes',
  /** The name of the links to the titles of a long text */
  index: 'Sections',
  loadPicture: 'Load image',
  loadPictureFrom: (host: string): string => `Load image from ${host}`,
  loadPictureWhy: 'Images from other sites load only when you ask.',
  /** In the place of a block or a line whose rule has a fault */
  notShown: 'This part cannot be shown.',
  /** The name of a picture without a text */
  picture: 'Image',
  /** After the address of a picture, for a screen reader */
  pictureMissing: 'is not there',
  /** The words in the line that counts the points of a list */
  states: {
    failed: 'failed',
    critical: 'critical',
    high: 'high',
    warning: 'warning',
    medium: 'medium',
    low: 'low',
    skipped: 'skipped',
    passed: 'passed',
  },
  taskDone: 'Done',
  taskOpen: 'Not done',
  tryAgain: 'Try again',
};

export type MarkdownWords = typeof markdownEnglish;

/** Gives the Markdown below it its texts in a different language. */
export const { Translation: MarkdownTranslation, useWords: useMarkdownWords } = createWords(markdownEnglish);
