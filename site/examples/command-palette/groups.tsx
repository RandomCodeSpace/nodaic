import { CommandPalette, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Grouped(): ReactElement {
  const [last, setLast] = useState('None');
  const run = (name: string) => () => setLast(name);
  return (
    <Stack align="start">
      <CommandPalette
        label="Project commands"
        shortcut={false}
        options={[
          { id: 'new', label: 'New invoice', group: 'Invoices', run: run('New invoice') },
          { id: 'send', label: 'Send reminders', group: 'Invoices', run: run('Send reminders') },
          { id: 'invite', label: 'Invite a person', group: 'People', shortcut: 'Alt+i', run: run('Invite') },
        ]}
      />
      <Text>Last command: {last}</Text>
    </Stack>
  );
}
