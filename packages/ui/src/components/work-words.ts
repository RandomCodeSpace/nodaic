import { useMemo } from 'react';
import { countText } from './count-text.ts';
import { useWords, type BaseWords } from './words.tsx';

/** The texts of the parts that show the work of a person or a program. They are not in `words.tsx`, as those of a diff. */
const english = {
  fileBinary: 'Binary',
  fileDeleted: 'Deleted',
  fileNew: 'New',
  fileRenamed: 'Renamed',
  fileComments: (count: number): string => (count === 1 ? '1 comment' : `${countText(count)} comments`),
  fileViewed: 'Viewed',
  filesFound: (count: number): string => (count === 1 ? '1 file' : `${countText(count)} files`),
  showMore: (count: number): string => `Show ${countText(count)} more`,
  taskDone: 'Done',
  taskFailed: 'Failed',
  taskOpen: 'Not started',
  taskRunning: 'Running',
  taskWaiting: 'Waiting',
  tasksDone: (count: number): string => `${countText(count)} done`,
};

export type WorkWords = typeof english;

export function useWorkWords(): BaseWords & WorkWords {
  const words = useWords();
  return useMemo(() => ({ ...english, ...words }), [words]);
}
