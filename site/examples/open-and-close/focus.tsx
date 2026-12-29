import { Button, Dialog, DialogClose, Field, Stack, TextInput } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';

export default function Details(): ReactElement {
  const note = useRef<HTMLInputElement>(null);
  const send = useRef<HTMLButtonElement>(null);
  return (
    <Stack direction="row" gap="s">
      <Dialog
        trigger={<Button>Add a note</Button>}
        title="Add a note"
        initialFocus={note}
        finalFocus={send}
        actions={<DialogClose variant="primary">Add</DialogClose>}
      >
        <Field label="Branch">
          <TextInput defaultValue="main" />
        </Field>
        <Field label="Note">
          <TextInput ref={note} />
        </Field>
      </Dialog>
      <Button ref={send}>Send the report</Button>
    </Stack>
  );
}
