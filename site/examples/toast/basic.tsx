import { Actions, Button, toast, Toaster } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Messages(): ReactElement {
  return (
    <>
      <Actions>
        <Button onClick={() => toast({ title: 'Report saved', tone: 'success' })}>Save</Button>
        <Button
          onClick={() =>
            toast({
              title: 'Run moved to the archive',
              action: { label: 'Undo', onClick: () => toast({ title: 'Run restored' }) },
            })
          }
        >
          Archive
        </Button>
        <Button
          onClick={() =>
            toast({
              title: 'The run failed',
              description: 'Step 12 returned an error.',
              tone: 'danger',
              timeout: 0,
            })
          }
        >
          Fail
        </Button>
      </Actions>
      <Toaster />
    </>
  );
}
