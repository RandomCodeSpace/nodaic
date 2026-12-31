import { CodeFiles, Stack, Text, type CodeLines } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files = [
  {
    path: 'config.yml',
    code: `server:
  port: 8080
  timeout: 30
store:
  kind: memory
  size: 512
log:
  level: info
`,
  },
];

export default function Select(): ReactElement {
  const [selected, setSelected] = useState<CodeLines>({
    path: 'config.yml',
    side: 'new',
    line: 3,
    from: { side: 'new', line: 2 },
  });
  const { path, line, from = selected } = selected;
  return (
    <Stack>
      <CodeFiles label="The file" files={files} selected={selected} onLinesPress={setSelected} />
      <Text>{`${path}#L${String(from.line)}-L${String(line)}`}</Text>
    </Stack>
  );
}
