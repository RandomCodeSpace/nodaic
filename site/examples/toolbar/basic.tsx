import { Text, Toolbar } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function DocumentTools(): ReactElement {
  const [done, setDone] = useState('No command yet');
  return (
    <>
      <Toolbar
        label="Invoice 2026-118"
        options={[
          { label: 'Save', onClick: () => setDone('Saved') },
          { label: 'Copy', onClick: () => setDone('Copied') },
          { label: 'Print', onClick: () => setDone('Sent to the printer') },
          { label: 'Delete', onClick: () => setDone('Not possible'), disabled: true },
        ]}
      />
      <Text tone="neutral">{done}</Text>
    </>
  );
}
