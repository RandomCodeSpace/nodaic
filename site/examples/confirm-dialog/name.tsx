import { Button, ConfirmDialog, Field, Stack, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function WriteTheName(): ReactElement {
  const [name, setName] = useState('');
  return (
    <Stack align="start">
      <ConfirmDialog
        trigger={<Button variant="danger">Delete the project</Button>}
        title="Delete the project?"
        description="All its runs and files go away."
        confirmLabel="Delete"
        variant="danger"
        disabled={name !== 'billing'}
        onConfirm={() => undefined}
        onClosed={() => setName('')}
      >
        <Field label="Write “billing” to go on">
          <TextInput value={name} onChange={(event) => setName(event.currentTarget.value)} />
        </Field>
      </ConfirmDialog>
    </Stack>
  );
}
