import { Field, Select, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const runs = { all: 48, failed: 3, running: 2 };

export default function RunFilter(): ReactElement {
  const [show, setShow] = useState<keyof typeof runs>('all');
  return (
    <>
      <Field label="Show">
        <Select
          value={show}
          onValueChange={setShow}
          options={[
            { value: 'all', label: 'All runs' },
            { value: 'failed', label: 'Failed runs' },
            { value: 'running', label: 'Runs in progress' },
          ]}
        />
      </Field>
      <Text>{runs[show]} runs</Text>
    </>
  );
}
