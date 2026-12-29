import { Button, CornerNotice } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Ask(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Ask in a corner</Button>
      {open ? (
        <CornerNotice
          title="Allow messages?"
          actions={
            <>
              <Button variant="primary" size="small" onClick={() => setOpen(false)}>
                Allow
              </Button>
              <Button variant="quiet" size="small" onClick={() => setOpen(false)}>
                Not now
              </Button>
            </>
          }
        >
          You get one when a run ends or waits for an answer.
        </CornerNotice>
      ) : null}
    </>
  );
}
