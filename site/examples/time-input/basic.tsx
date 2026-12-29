import { TimeInput } from '@nodaic/dates';
import { Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Backup(): ReactElement {
  return (
    <Field label="Start of the backup, UTC">
      <TimeInput defaultValue="02:00" />
    </Field>
  );
}
