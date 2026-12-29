import { Field, Stack, TextArea, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Release(): ReactElement {
  return (
    <Stack>
      <Field label="Release title">
        <TextInput defaultValue="Version 2.4.0" />
      </Field>
      <Field label="Release notes">
        <TextArea placeholder="What changed?" />
      </Field>
    </Stack>
  );
}
