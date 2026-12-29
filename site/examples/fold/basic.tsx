import { Button, Fold, Stack, Text } from '@nodaic/ui';
import { useId, useState, type ReactElement } from 'react';

export default function Costs(): ReactElement {
  const id = useId();
  const [open, setOpen] = useState(false);
  return (
    <Stack gap="s">
      <Button aria-expanded={open} aria-controls={id} onClick={() => setOpen(!open)}>
        {open ? 'Hide the costs' : 'Show the costs'}
      </Button>
      <Fold id={id} open={open}>
        <Text>12 hours of work and 3 tests.</Text>
      </Fold>
    </Stack>
  );
}
