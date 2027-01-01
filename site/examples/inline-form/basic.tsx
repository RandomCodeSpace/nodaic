import { Button, Field, Grid, InlineForm, Stack, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function AddHost(): ReactElement {
  const [open, setOpen] = useState(false);
  const close = (): void => setOpen(false);
  return (
    <Stack align="stretch">
      <Stack direction="row">
        <Button onClick={() => setOpen(true)} disabled={open}>
          Add a host
        </Button>
      </Stack>
      {open ? (
        <InlineForm
          aria-label="New host"
          onCancel={close}
          onSubmit={(event) => {
            event.preventDefault();
            close();
          }}
          actions={
            <>
              <Button type="submit" variant="primary">
                Add
              </Button>
              <Button variant="quiet" onClick={close}>
                Cancel
              </Button>
            </>
          }
          note="Both fields are necessary."
        >
          <Grid min="s" gap="s">
            <Field label="Address">
              <TextInput required placeholder="git.example.com" />
            </Field>
            <Field label="Token">
              <TextInput required type="password" />
            </Field>
          </Grid>
        </InlineForm>
      ) : null}
    </Stack>
  );
}
