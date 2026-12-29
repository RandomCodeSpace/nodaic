import { Button, ConfirmDialog, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const wait = () => new Promise((done) => setTimeout(done, 1500));

export default function DeleteRun(): ReactElement {
  const [state, setState] = useState('The run is here.');
  return (
    <Stack align="start">
      <ConfirmDialog
        trigger={<Button variant="danger">Delete</Button>}
        title="Delete this run?"
        description="The log and the files of the run go away. You cannot get them back."
        confirmLabel="Delete"
        variant="danger"
        onConfirm={async () => {
          await wait();
          setState('The run is deleted.');
        }}
      />
      <Text>{state}</Text>
    </Stack>
  );
}
