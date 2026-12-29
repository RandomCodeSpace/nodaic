import { Field, Rating } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Support(): ReactElement {
  return (
    <Field label="How good was the answer?">
      <Rating />
    </Field>
  );
}
