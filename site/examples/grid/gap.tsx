import { Field, Grid, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Person(): ReactElement {
  return (
    <Grid min="s" gap="s">
      <Field label="First name">
        <TextInput autoComplete="given-name" />
      </Field>
      <Field label="Last name">
        <TextInput autoComplete="family-name" />
      </Field>
    </Grid>
  );
}
