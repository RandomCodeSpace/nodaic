import { Field, Slider } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Timeout(): ReactElement {
  return (
    <Field label="Stop a run after">
      <Slider min={5} max={60} step={5} defaultValue={20} showValue valueText={(value) => `${value} min`} />
    </Field>
  );
}
