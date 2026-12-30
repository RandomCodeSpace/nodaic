import { CodeView, Stack, Text, type CodeRange } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const code = `server:
  port: 8080
  timeout: 30
store:
  kind: memory
  size: 512
log:
  level: info
`;

export default function Select(): ReactElement {
  const [selected, setSelected] = useState<CodeRange | null>([2, 3]);
  const [first, last] = typeof selected === 'number' ? [selected, selected] : (selected ?? []);
  return (
    <Stack>
      <CodeView label="config.yml" code={code} selected={selected} onSelectedChange={setSelected} />
      <Text>
        {first === undefined
          ? 'Press a number to select its line.'
          : `config.yml#L${String(first)}-L${String(last)}`}
      </Text>
    </Stack>
  );
}
