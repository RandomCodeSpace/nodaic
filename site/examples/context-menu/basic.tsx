import { Card, ContextMenu, MenuItem, MenuSeparator, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function RunCard(): ReactElement {
  const [last, setLast] = useState('None');
  return (
    <Stack>
      <ContextMenu
        trigger={
          <Card tabIndex={0} title="Run 1482">
            Right-click this card, or press and hold it.
          </Card>
        }
      >
        <MenuItem onClick={() => setLast('Run again')}>Run again</MenuItem>
        <MenuSeparator />
        <MenuItem tone="danger" onClick={() => setLast('Delete the run')}>
          Delete the run
        </MenuItem>
      </ContextMenu>
      <Text>Last action: {last}</Text>
    </Stack>
  );
}
