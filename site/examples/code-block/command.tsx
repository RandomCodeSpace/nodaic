import { Card, CodeBlock } from '@nodaic/ui';
import type { ReactElement } from 'react';

const command = 'pnpm exec backup --to s3://copies --keep 7 --no-progress && rm -rf ./old-copies';

export default function Command(): ReactElement {
  return (
    <Card title="Run each night">
      <CodeBlock variant="quiet" copy="hover" wrap code={`$ ${command}`} copyText={command} />
    </Card>
  );
}
