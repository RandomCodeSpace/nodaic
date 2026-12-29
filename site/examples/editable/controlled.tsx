import { Editable, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Branch(): ReactElement {
  const [name, setName] = useState('feat/login');
  return (
    <>
      <Editable aria-label="Branch name" value={name} onValueChange={setName} />
      <Text aria-live="polite">Saved as {name}</Text>
    </>
  );
}
