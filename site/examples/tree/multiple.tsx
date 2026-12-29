import { Text, Tree } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const options = [
  { value: 'invoices.db', label: 'invoices.db' },
  { value: 'uploads', label: 'uploads' },
  { value: 'settings.json', label: 'settings.json' },
] as const;

type File = (typeof options)[number]['value'];

export default function Restore(): ReactElement {
  const [value, setValue] = useState<readonly File[]>(['invoices.db']);
  return (
    <>
      <Tree multiple label="Files to restore" value={value} onValueChange={setValue} options={options} />
      <Text>{value.length} selected</Text>
    </>
  );
}
