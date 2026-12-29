import { Field, RadioGroup } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Environment(): ReactElement {
  const [value, setValue] = useState<'staging' | 'production'>();
  return (
    <Field label="Environment" error={value ? undefined : 'Select where to publish.'}>
      <RadioGroup
        required
        onValueChange={setValue}
        options={[
          { value: 'staging', label: 'Staging' },
          { value: 'production', label: 'Production' },
        ]}
      />
    </Field>
  );
}
