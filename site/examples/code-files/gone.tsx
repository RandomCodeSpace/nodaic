import { CodeFiles, type CodeFile } from '@nodaic/ui';
import type { ReactElement } from 'react';

const files: CodeFile[] = [
  {
    path: 'src/cart.ts',
    code: `export function total(items: Item[]): number {
  let sum = 0;
  for (const item of items) {
    sum += item.price * item.count;
  }
  // The price is in cents.
  return Math.round(sum);
}
`,
    addedLines: [4, [6, 7]],
    gone: [
      { before: 4, lines: ['    sum += item.price;'] },
      { before: 6, lines: ['  if (sum < 0) {', '    sum = 0;', '  }'] },
      { before: 9, lines: ['', 'export default total;'] },
    ],
  },
];

export default function Gone(): ReactElement {
  return <CodeFiles label="The file" files={files} />;
}
