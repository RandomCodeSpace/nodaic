import { TimeInput } from '@nodaic/dates';
import { Field } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Call(): ReactElement {
  return (
    <Field label="Time of the call" hint="From 09:00 to 17:00.">
      <TimeInput min="09:00" max="17:00" step={15} defaultValue="10:15" />
    </Field>
  );
}
