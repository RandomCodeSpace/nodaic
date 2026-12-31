import { Composer, type ComposerLive } from '@nodaic/chat';
import { Text, type MeterState } from '@nodaic/ui';
import { useMemo, useState, type ReactElement } from 'react';

const states: MeterState[] = [
  { value: 'done', label: 'done', tone: 'success' },
  { value: 'running', label: 'running', tone: 'work' },
  { value: 'open', label: 'open', free: true },
];
const tasks = ['done', 'done', 'done', 'running', 'running', 'open', 'open', 'open'];

export default function Live(): ReactElement {
  const [pressed, setPressed] = useState('');
  const [since] = useState(() => Date.now() - 18_000);
  const live = useMemo<ComposerLive>(
    () => ({
      state: 'Thinking',
      text: 'Check the contrast of the colors',
      since,
      onOpen: () => setPressed('The steps open.'),
      openLabel: 'Show the steps',
      progress: {
        label: 'Tasks',
        text: '3 of 8',
        states,
        items: tasks,
        onOpen: () => setPressed('The list of tasks opens.'),
      },
      counts: '3 agents, 2 files',
    }),
    [since],
  );
  return (
    <>
      <Composer
        label="Message"
        placeholder="Guide this turn"
        live={live}
        running
        onStop={() => setPressed('It stops.')}
        sendWhileRunning
        onSend={() => undefined}
      />
      <Text tone="neutral">{pressed}</Text>
    </>
  );
}
