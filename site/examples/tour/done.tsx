import { Button, Stack, Text, Tour } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';

export default function Done(): ReactElement {
  const button = useRef<HTMLButtonElement>(null);
  const [state, setState] = useState('Not started');
  return (
    <Stack align="start">
      <Button ref={button}>New invoice</Button>
      <Tour
        label="Start the tour"
        onOpenChange={(open) => setState(open ? 'Open' : 'Closed')}
        steps={[{ target: () => button.current, title: 'Invoices', description: 'Start here.' }]}
      />
      <Text>Tour: {state}</Text>
    </Stack>
  );
}
