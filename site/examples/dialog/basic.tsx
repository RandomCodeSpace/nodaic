import { Button, Dialog, DialogClose, Field, Stack, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Rename(): ReactElement {
  return (
    <Stack align="start">
      <Dialog
        trigger={<Button>Rename</Button>}
        title="Rename the project"
        description="The address of the project stays the same."
        actions={
          <>
            <DialogClose variant="quiet">Cancel</DialogClose>
            <DialogClose variant="primary">Save</DialogClose>
          </>
        }
      >
        <Field label="New name">
          <TextInput defaultValue="billing-service" />
        </Field>
      </Dialog>
    </Stack>
  );
}
