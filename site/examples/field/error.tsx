import { Field, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function TakenName(): ReactElement {
  const [name, setName] = useState('billing');
  return (
    <Field
      label="Project name"
      error={name === 'billing' ? 'This name is in use. Type a different name.' : undefined}
    >
      <TextInput value={name} onChange={(event) => setName(event.target.value)} />
    </Field>
  );
}
