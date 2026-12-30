import { Button, ShellBlock, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const last = 40;

export default function Live(): ReactElement {
  const [count, setCount] = useState(6);
  const lines = Array.from({ length: count }, (_, at) => `copied file ${String(at + 1)} of ${String(last)}`);
  return (
    <Stack>
      <ShellBlock
        label="The copy"
        height="small"
        follow
        running={count < last}
        entries={[
          { command: 'mkdir -p backup' },
          { command: 'cp -v data/* backup', output: lines.join('\n') },
        ]}
      />
      <Button disabled={count >= last} onClick={() => setCount(Math.min(last, count + 6))}>
        Copy more files
      </Button>
    </Stack>
  );
}
