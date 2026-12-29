import { Field, PinInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Code(): ReactElement {
  return (
    <Field label="Sign-in code" hint="We sent it to your phone.">
      <PinInput />
    </Field>
  );
}
