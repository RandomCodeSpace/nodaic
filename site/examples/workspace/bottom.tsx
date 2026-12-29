import { Button, Stack, Text, Workspace } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './workspace.css';

export default function Editor(): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Workspace
      className="example-workspace"
      bottom={{
        label: 'Output',
        open,
        content: (
          <Stack padding="m">
            <Text>Build finished in 41 s.</Text>
          </Stack>
        ),
      }}
    >
      <Stack padding="m" gap="s" align="start">
        <Text>The script has 14 lines.</Text>
        <Button aria-expanded={open} onClick={() => setOpen(!open)}>
          Output
        </Button>
      </Stack>
    </Workspace>
  );
}
