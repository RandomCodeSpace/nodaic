import { Button, ConfirmDialog, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const refuse = () =>
  new Promise((_, fail) => setTimeout(() => fail(new Error('The server refused it.')), 1000));

export default function Publish(): ReactElement {
  return (
    <Stack align="start">
      <ConfirmDialog
        trigger={<Button>Publish</Button>}
        title="Publish this report?"
        confirmLabel="Publish"
        errorText="The server did not publish the report. Try again."
        onConfirm={refuse}
      />
    </Stack>
  );
}
