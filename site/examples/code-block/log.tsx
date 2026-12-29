import { CodeBlock } from '@nodaic/ui';
import type { ReactElement } from 'react';

const lines = Array.from({ length: 200 }, (_, at) => `copied file ${String(at + 1)} of 200`);

export default function Log(): ReactElement {
  return <CodeBlock title="Last night" height="small" code={lines.join('\n')} />;
}
