import { CodeBlock } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Log(): ReactElement {
  return (
    <CodeBlock
      title="run 1481"
      code={[
        [{ text: '12:04:02 ' }, { text: 'passed', tone: 'success' }, { text: ' install' }],
        [{ text: '12:04:40 ' }, { text: 'passed', tone: 'success' }, { text: ' build' }],
        [{ text: '12:05:12 ' }, { text: 'failed', tone: 'danger' }, { text: ' unit tests' }],
      ]}
    />
  );
}
