import { Button, CodeBlock, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Output(): ReactElement {
  const [count, setCount] = useState(30);
  const lines = Array.from({ length: count }, (_, at) => `copied file ${String(at + 1)}`);
  return (
    <Stack>
      <CodeBlock title="Copy" height="small" follow code={lines.join('\n')} />
      <Button onClick={() => setCount(count + 5)}>Copy 5 more files</Button>
    </Stack>
  );
}
