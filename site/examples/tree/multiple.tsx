import { Text, Tree } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Restore(): ReactElement {
  const [value, setValue] = useState<readonly string[]>(['invoices.db']);
  return (
    <>
      <Tree
        multiple
        label="Files to restore"
        value={value}
        onValueChange={setValue}
        options={[
          { value: 'invoices.db', label: 'invoices.db' },
          { value: 'uploads', label: 'uploads' },
          { value: 'settings.json', label: 'settings.json' },
        ]}
      />
      <Text>{value.length} selected</Text>
    </>
  );
}
