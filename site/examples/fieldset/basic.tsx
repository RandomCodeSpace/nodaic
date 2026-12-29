import { Field, Fieldset, TextInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Address(): ReactElement {
  return (
    <Fieldset legend="Billing address">
      <Field label="Street">
        <TextInput autoComplete="street-address" />
      </Field>
      <Field label="City">
        <TextInput autoComplete="address-level2" />
      </Field>
    </Fieldset>
  );
}
