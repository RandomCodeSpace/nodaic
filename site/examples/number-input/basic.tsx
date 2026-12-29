import { Field, NumberInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Retries(): ReactElement {
  return (
    <Field label="Retries after a failed step" hint="From 0 to 5.">
      <NumberInput defaultValue={2} min={0} max={5} />
    </Field>
  );
}
