import { TaskList, type TaskItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

const tasks: TaskItem[] = [
  { id: 'read', title: 'Read the page', state: 'done', end: '14:02' },
  { id: 'colors', title: 'List the colors', state: 'done', end: '14:03' },
  { id: 'contrast', title: 'Check the contrast', state: 'running' },
  { id: 'install', title: 'Install the test tool', state: 'open' },
  { id: 'run', title: 'Run the tests', state: 'waiting', detail: 'Waits for: Install the test tool' },
  { id: 'texts', title: 'Find pictures without a text', state: 'running' },
];

export default function Tasks(): ReactElement {
  return <TaskList label="Tasks" tasks={tasks} />;
}
