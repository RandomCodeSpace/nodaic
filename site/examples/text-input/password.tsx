import { Field, PasswordInput } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function NewPassword(): ReactElement {
  return (
    <Field label="New password" hint="Use 12 characters or more.">
      <PasswordInput autoComplete="new-password" minLength={12} />
    </Field>
  );
}
