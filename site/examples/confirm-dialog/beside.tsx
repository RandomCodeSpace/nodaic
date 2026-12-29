import { Button, ConfirmDialog, Stack, Text } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';

export default function Beside(): ReactElement {
  const remove = useRef<HTMLButtonElement>(null);
  const [open, setOpen] = useState(false);
  const [state, setState] = useState('The file is here.');
  return (
    <Stack align="start">
      <Button ref={remove} onClick={() => setOpen(true)}>
        Delete the file
      </Button>
      <ConfirmDialog
        anchor={remove}
        open={open}
        onOpenChange={setOpen}
        title="Delete this file?"
        description="You cannot get it back."
        confirmLabel="Delete"
        cancelLabel="Keep"
        variant="danger"
        onConfirm={() => setState('The file is deleted.')}
        extraAction={{ label: 'Archive', onClick: () => setState('The file is in the archive.') }}
      />
      <Text>{state}</Text>
    </Stack>
  );
}
