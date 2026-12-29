import { Field, PinInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function InviteCode(): ReactElement {
  return (
    <Field label="Invitation code">
      <PinInput characters="any" length={5} defaultValue="K7Q" />
    </Field>
  );
}
