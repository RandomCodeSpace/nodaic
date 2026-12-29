import { CommandPalette, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Commands(): ReactElement {
  const [last, setLast] = useState('None');
  return (
    <Stack align="start">
      <CommandPalette
        label="Commands"
        shortcut={false}
        options={[
          { id: 'run', label: 'Start a run', run: () => setLast('Start a run') },
          { id: 'log', label: 'Open the last log', run: () => setLast('Open the last log') },
        ]}
      />
      <Text>Last command: {last}</Text>
    </Stack>
  );
}
