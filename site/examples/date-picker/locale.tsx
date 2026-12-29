import { DatePicker } from '@nodaic/dates';
import { Field, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Countries(): ReactElement {
  return (
    <Stack align="stretch">
      <Field label="Delivery, United Kingdom">
        <DatePicker locale="en-GB" defaultValue="2027-03-04" />
      </Field>
      <Field label="Delivery, Germany">
        <DatePicker locale="de-DE" defaultValue="2027-03-04" />
      </Field>
    </Stack>
  );
}
