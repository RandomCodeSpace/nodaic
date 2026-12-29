import { Banner, Button, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Version(): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Stack align="stretch">
      <Banner aria-label="New version" tone="success" open={open} onOpenChange={setOpen}>
        Version 2.4.0 is ready.
      </Banner>
      <div>
        <Button disabled={open} onClick={() => setOpen(true)}>
          Show the banner again
        </Button>
      </div>
    </Stack>
  );
}
