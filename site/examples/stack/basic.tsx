import { Button, Field, Stack, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Rename(): ReactElement {
  return (
    <Stack gap="l" align="start">
      <Field label="New name">
        <TextInput defaultValue="billing-service" />
      </Field>
      <Button>Rename</Button>
    </Stack>
  );
}
