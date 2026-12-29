import { Field, NumberInput, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Budget(): ReactElement {
  return (
    <Stack>
      <Field label="Budget per month">
        <NumberInput
          defaultValue={1200}
          step={100}
          min={0}
          locale="en-US"
          format={{ style: 'currency', currency: 'EUR' }}
        />
      </Field>
      <Field label="Warn at this part of the budget">
        <NumberInput
          defaultValue={0.8}
          step={0.05}
          min={0}
          max={1}
          locale="en-US"
          format={{ style: 'percent' }}
        />
      </Field>
    </Stack>
  );
}
