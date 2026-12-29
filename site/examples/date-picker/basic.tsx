import { DatePicker } from '@nodaic/dates';
import { Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Payment(): ReactElement {
  return (
    <Field label="Day of the payment">
      <DatePicker defaultValue="2027-01-15" />
    </Field>
  );
}
