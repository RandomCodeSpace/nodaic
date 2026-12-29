import { Field, Slider } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Size(): ReactElement {
  return (
    <Field label="Memory">
      <Slider
        min={1}
        max={8}
        defaultValue={4}
        valueText={(value) => `${value} GB`}
        marks={[
          { value: 1, label: '1 GB' },
          { value: 4, label: '4 GB' },
          { value: 8, label: '8 GB' },
        ]}
      />
    </Field>
  );
}
