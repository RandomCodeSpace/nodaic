import { Field, Fieldset, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Window(): ReactElement {
  const [start, setStart] = useState('17:00');
  const [end, setEnd] = useState('09:00');
  return (
    <Fieldset
      legend="Maintenance window"
      error={start >= end ? 'The end must be after the start.' : undefined}
    >
      <Field label="Start">
        <TextInput type="time" value={start} onChange={(event) => setStart(event.target.value)} />
      </Field>
      <Field label="End">
        <TextInput type="time" value={end} onChange={(event) => setEnd(event.target.value)} />
      </Field>
    </Fieldset>
  );
}
