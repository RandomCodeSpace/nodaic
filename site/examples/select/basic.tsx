import { Field, Select } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Region(): ReactElement {
  return (
    <Field label="Region">
      <Select
        defaultValue="fra"
        options={[
          { value: 'fra', label: 'Frankfurt' },
          { value: 'iad', label: 'Washington' },
          { value: 'sin', label: 'Singapore' },
          { value: 'syd', label: 'Sydney', disabled: true },
        ]}
      />
    </Field>
  );
}
