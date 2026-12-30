import { Button, Note, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function News(): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Stack align="stretch">
      <Note title="Reports are faster" open={open} onOpenChange={setOpen}>
        A report of one year now needs two seconds.
      </Note>
      <div>
        <Button onClick={() => setOpen(true)}>Show the news again</Button>
      </div>
    </Stack>
  );
}
