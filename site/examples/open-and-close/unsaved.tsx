import { Button, Dialog, DialogClose, Field, Stack, TextArea } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Note(): ReactElement {
  return (
    <Stack align="start">
      <Dialog
        trigger={<Button>Write a note</Button>}
        title="Write a note"
        actions={
          <>
            <DialogClose variant="quiet">Cancel</DialogClose>
            <DialogClose variant="primary">Save the note</DialogClose>
          </>
        }
      >
        <Field label="Note">
          <TextArea />
        </Field>
      </Dialog>
    </Stack>
  );
}
