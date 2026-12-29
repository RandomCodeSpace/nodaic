import { Button, Menu, MenuItem, MenuSeparator, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function RunMenu(): ReactElement {
  const [last, setLast] = useState('None');
  return (
    <Stack align="start">
      <Menu trigger={<Button>Run actions</Button>}>
        <MenuItem hint="R" onClick={() => setLast('Run again')}>
          Run again
        </MenuItem>
        <MenuItem onClick={() => setLast('Open the log')}>Open the log</MenuItem>
        <MenuSeparator />
        <MenuItem tone="danger" onClick={() => setLast('Delete the run')}>
          Delete the run
        </MenuItem>
      </Menu>
      <Text>Last action: {last}</Text>
    </Stack>
  );
}
