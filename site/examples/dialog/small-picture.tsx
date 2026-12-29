import { Button, Dialog, DialogClose } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function SmallPicture(): ReactElement {
  return (
    <Dialog
      trigger={<Button>Open the picture</Button>}
      size="content"
      title="Four runs"
      description="One run failed."
      actions={<DialogClose>Close</DialogClose>}
    >
      <img src="/nodaic/pictures/runs.svg" alt="A list of four runs. One run failed." />
    </Dialog>
  );
}
