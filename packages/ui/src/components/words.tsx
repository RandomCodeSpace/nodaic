'use client';

import { createWords } from './create-words.tsx';
import type { CodeFilesWords } from './code-files-words.ts';
import type { CommandLogWords } from './command-log-words.ts';
import type { WorkWords } from './work-words.ts';

/** The texts that the components have of their own. */
export const english = {
  /** Before the name of what a small "i" explains */
  about: 'About',
  /** The zoom of 100 % */
  actualSize: 'Actual size',
  back: 'Back',
  breadcrumbs: 'Breadcrumbs',
  cancel: 'Cancel',
  close: 'Close',
  closeTabHint: 'Delete closes this tab',
  closeNavigation: 'Close navigation',
  codeBlock: 'Code',
  commandRuns: 'The command runs',
  commands: 'Commands',
  commandsFailed: 'Cannot load commands.',
  commandsLoading: 'Loading commands…',
  copied: 'Copied',
  copy: 'Copy',
  copyCommand: (command: string): string => `Copy the command ${command}`,
  copyCommands: 'Copy all commands',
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
  discard: 'Discard',
  /** The link that saves a file */
  download: 'Download',
  finish: 'Finish',
  /** Shows all of a picture */
  fit: 'Fit',
  from: 'From',
  image: 'Image',
  /** The name of the button of a picture that is not there */
  imageFailed: (name: string): string => `${name}. The image could not be shown.`,
  increase: 'Increase',
  keepWriting: 'Keep writing',
  loading: 'Loading…',
  loadingFailed: 'Loading failed. Open it again to try once more.',
  /** The language of dates and numbers, for example `de`. */
  locale: 'en',
  more: 'more',
  moreActions: 'More actions',
  moreBelow: 'More below',
  navigation: 'Navigation',
  next: 'Next',
  noCommands: 'No commands found.',
  noMatch: 'No match.',
  /** A person closes a window with text that is only there. */
  notSaved: 'Your text is not saved.',
  notDone: 'That did not work. Try again.',
  notice: 'Notice',
  notifications: 'Notifications',
  open: 'Open',
  openColorPicker: 'Open the color picker',
  openNavigation: 'Open navigation',
  page: (number: number): string => `Page ${String(number)}`,
  /** The parts of a path that have no room */
  pathStart: 'Start of the path',
  preview: 'Preview',
  previous: 'Previous',
  qrNoRoom: 'This place is too narrow for the code.',
  qrTooLong: 'This text is too long for the code.',
  recent: 'Recent',
  /** The mark on a choice */
  recommended: 'Recommended',
  remove: (name: string): string => `Remove ${name}`,
  removeFilter: (name: string): string => `Remove filter: ${name}`,
  resizeHint: 'Drag to resize · Double-click to reset',
  rowsIn: (title: string): string => `Rows in ${title}`,
  /** The answer to a change. */
  saved: 'Saved',
  saving: 'Saving',
  search: 'Search',
  searchCommands: 'Search commands',
  selectFile: 'Select a file',
  shellBlock: 'Commands and their output',
  showLess: 'Less',
  showPassword: 'Show password',
  /** Opens the complete rule of a setting. */
  showRest: 'More',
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
  undo: 'Undo',
  unknown: 'Unknown',
  zoomIn: 'Zoom in',
  zoomOut: 'Zoom out',
  /** The link to the complete picture */
  openOriginal: 'Open original',
};

/** The texts that each component loads. The large components have a file of their own. */
export type BaseWords = typeof english;

export type Words = BaseWords & CodeFilesWords & CommandLogWords & WorkWords;

/** Gives the components below it their texts in a different language. */
export const { Translation, useWords } = createWords<
  BaseWords & Partial<CodeFilesWords & CommandLogWords & WorkWords>
>(english);
