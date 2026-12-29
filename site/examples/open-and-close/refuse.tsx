import { Button, Dialog, DialogClose, Field, Stack, TextArea } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Note(): ReactElement {
  const [text, setText] = useState('');
  const [warning, setWarning] = useState(false);
  return (
    <Stack align="start">
      <Dialog
        trigger={<Button>Write a note</Button>}
        title="Write a note"
        actions={
          <>
            <DialogClose variant="quiet" onClick={() => setText('')}>
              Delete the note
            </DialogClose>
            <DialogClose variant="primary">Save the note</DialogClose>
          </>
        }
        onOpenChange={(open, { reason, cancel }) => {
          const early = !open && text !== '' && (reason === 'outside' || reason === 'escape');
          if (early) cancel();
          setWarning(early);
        }}
      >
        <Field label="Note" error={warning ? 'Save the note or delete it.' : undefined}>
          <TextArea value={text} onChange={(event) => setText(event.currentTarget.value)} />
        </Field>
      </Dialog>
    </Stack>
  );
}
