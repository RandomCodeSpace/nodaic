'use client';

import { createWords } from './create-words.tsx';
import type { DiffWords } from './diff-words.ts';

/** The texts that the components have of their own. */
export const english = {
  back: 'Back',
  breadcrumbs: 'Breadcrumbs',
  cancel: 'Cancel',
  close: 'Close',
  closeTabHint: 'Delete closes this tab',
  closeNavigation: 'Close navigation',
  codeBlock: 'Code',
  commands: 'Commands',
  commandsFailed: 'Cannot load commands.',
  commandsLoading: 'Loading commands…',
  copied: 'Copied',
  copy: 'Copy',
  copyFailed: 'Copy failed',
  copying: 'Copying…',
  correctFaults: 'Correct these faults',
  decrease: 'Decrease',
  details: 'Details',
  durationUnits: { day: 'd', hour: 'h', minute: 'm', second: 's', millisecond: 'ms' },
  fileRefused: {
    type: 'has a type that is not permitted.',
    size: 'is too large.',
    count: 'is one file too many.',
  },
  finish: 'Finish',
  from: 'From',
  image: 'Image',
  increase: 'Increase',
  loading: 'Loading…',
  loadingFailed: 'Loading failed. Open it again to try once more.',
  /** The language of dates and numbers, for example `de`. */
  locale: 'en',
  more: 'more',
  navigation: 'Navigation',
  next: 'Next',
  noCommands: 'No commands found.',
  noMatch: 'No match.',
  notDone: 'That did not work. Try again.',
  notice: 'Notice',
  notifications: 'Notifications',
  openColorPicker: 'Open the color picker',
  openNavigation: 'Open navigation',
  page: (number: number): string => `Page ${String(number)}`,
  preview: 'Preview',
  previous: 'Previous',
  qrTooLong: 'This text is too long for the code.',
  recent: 'Recent',
  remove: (name: string): string => `Remove ${name}`,
  search: 'Search',
  searchCommands: 'Search commands',
  selectFile: 'Select a file',
  showPassword: 'Show password',
  skip: 'Skip to the content',
  slide: (number: number): string => `Slide ${String(number)}`,
  slidePosition: (number: number, total: number): string => String(number) + ' of ' + String(total),
  stars: (value: number, max: number): string => `${String(value)} of ${String(max)}`,
  stepCurrent: 'current',
  stepDone: 'done',
  stepFailed: 'failed',
  stepLine: (number: number, total: number, label: string): string =>
    `${String(number)} of ${String(total)}: ${label}`,
  stepOpen: 'open',
  to: 'To',
  tryAgain: 'Try again',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
};

export type Words = typeof english & DiffWords;

/** Gives the components below it their texts in a different language. */
export const { Translation, useWords } = createWords<typeof english & Partial<DiffWords>>(english);
