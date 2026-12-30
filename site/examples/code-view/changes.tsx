import { CodeView } from '@nodaic/ui';
import type { ReactElement } from 'react';

const code = `export function total(items: Item[]): number {
  let sum = 0;
  for (const item of items) {
    sum += item.price * item.count;
  }
  // The price is in cents.
  return Math.round(sum);
}
`;

export default function Changes(): ReactElement {
  return <CodeView label="src/cart.ts" code={code} added={[4, [6, 7]]} />;
}
