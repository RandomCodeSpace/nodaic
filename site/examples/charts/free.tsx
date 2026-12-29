import { FreeChart } from '@nodaic/graph/charts';
import { Field, Select, Stack } from '@nodaic/ui';
import { useState } from 'react';
import { kinds } from './kinds.ts';

const names = Object.keys(kinds);

export default function Free() {
  const [name, setName] = useState('Bars that add up');
  return (
    <Stack>
      <Field label="Kind">
        <Select
          options={names.map((value) => ({ value, label: value }))}
          value={name}
          onValueChange={setName}
        />
      </Field>
      <FreeChart key={name} option={kinds[name] ?? {}} />
    </Stack>
  );
}
