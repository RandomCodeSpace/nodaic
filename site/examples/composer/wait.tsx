import { Composer, type ComposerLive } from '@nodaic/chat';
import { Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const lines: readonly ComposerLive[] = [
  { state: 'Needs an answer', text: 'Which version do you want to release?', time: '3m', tone: 'attention' },
  { state: 'Failed', text: 'The connection to the server stopped', time: '1m', tone: 'danger' },
  { state: 'New branch', text: 'After the second answer', tone: 'neutral' },
];

export default function Waits(): ReactElement {
  return (
    <Stack>
      {lines.map((live) => (
        <Composer
          key={live.state}
          label={live.state}
          placeholder="Write a message"
          live={live}
          onSend={() => undefined}
        />
      ))}
    </Stack>
  );
}
