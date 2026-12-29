import { CodeBlock, ScrollArea } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Log(): ReactElement {
  return (
    <ScrollArea label="Last log lines">
      <CodeBlock
        title="deploy.log"
        code="12:04:11 INFO deploy billing-service version=2.4.0 region=fra replicas=3 strategy=rolling"
      />
    </ScrollArea>
  );
}
