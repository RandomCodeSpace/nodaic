import { Field, Slider } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Volume(): ReactElement {
  return (
    <Field label="Volume of alerts">
      <Slider defaultValue={60} showValue />
    </Field>
  );
}
