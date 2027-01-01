import { TaskList, type TaskItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

const tasks: readonly TaskItem[] = [
  { id: 'tool', title: 'Install the tool', state: 'open' },
  { id: 'contrast', title: 'Correct the contrast', state: 'done', end: '10:28' },
  { id: 'labels', title: 'Search for missing labels', state: 'running' },
];

export default function Tasks(): ReactElement {
  return <TaskList label="Tasks of this message" order="given" tasks={tasks} />;
}
