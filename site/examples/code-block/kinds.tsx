import { CodeBlock, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Source(): ReactElement {
  return (
    <CodeBlock
      title="backup.ts"
      aside={<Tag>TypeScript</Tag>}
      lineNumbers
      code={[
        [{ text: '// Keeps the last copies', kind: 'comment' }],
        [
          { text: 'export function', kind: 'keyword' },
          { text: ' ' },
          { text: 'keep', kind: 'name' },
          { text: '(copies: ' },
          { text: 'Copy', kind: 'name' },
          { text: '[]) {' },
        ],
        [
          { text: '  ' },
          { text: 'const', kind: 'keyword' },
          { text: ' last = copies.slice(-' },
          { text: '7', kind: 'number' },
          { text: ');' },
        ],
        [{ text: '  log(' }, { text: "'7 copies are safe'", kind: 'string' }, { text: ');' }],
        [{ text: '  ' }, { text: 'return', kind: 'keyword' }, { text: ' last;' }],
        [{ text: '}' }],
      ]}
    />
  );
}
