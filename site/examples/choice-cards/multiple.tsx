import { ChoiceCards, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Services(): ReactElement {
  const [value, setValue] = useState<readonly ('database' | 'queue' | 'storage')[]>(['database']);
  return (
    <>
      <ChoiceCards
        multiple
        label="Services"
        value={value}
        onValueChange={setValue}
        options={[
          { value: 'database', label: 'Database', detail: 'PostgreSQL with daily copies.' },
          { value: 'queue', label: 'Queue', detail: 'For work that runs later.' },
          { value: 'storage', label: 'File storage', detail: 'For uploads of users.' },
        ]}
      />
      <Text>{value.length} selected</Text>
    </>
  );
}
