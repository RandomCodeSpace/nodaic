import { Button, Stack, TaskList, Text, type TaskItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const tasks: TaskItem[] = [
  { id: 'read', title: 'Read the template', state: 'done', end: '14:02' },
  { id: 'contrast', title: 'Check the contrast', state: 'running' },
  { id: 'install', title: 'Install the tools', state: 'open' },
  { id: 'lint', title: 'Run the linter', state: 'waiting' },
];

export default function Tasks(): ReactElement {
  const [opened, setOpened] = useState<string | null>('lint');
  const details = (id: string): ReactElement =>
    id === 'lint' ? (
      <Stack direction="row" gap="xs" align="baseline" wrap>
        <Text size="s">It waits for</Text>
        <Button variant="link" onClick={() => setOpened('install')}>
          Install the tools
        </Button>
      </Stack>
    ) : (
      <Text size="s">It waits for nothing.</Text>
    );
  return (
    <TaskList label="Tasks" tasks={tasks} opened={opened} onOpenedChange={setOpened} contentOf={details} />
  );
}
