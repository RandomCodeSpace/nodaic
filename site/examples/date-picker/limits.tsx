import { DatePicker } from '@nodaic/dates';
import { Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Meeting(): ReactElement {
  return (
    <Field label="Day of the review" hint="From 4 to 29 January 2027.">
      <DatePicker min="2027-01-04" max="2027-01-29" />
    </Field>
  );
}
