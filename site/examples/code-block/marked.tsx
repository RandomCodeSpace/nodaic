import { CodeBlock } from '@nodaic/ui';
import type { ReactElement } from 'react';

const code = `export const session = {
  store: 'database',
  minutes: 30,
  secure: true,
};`;

export default function Config(): ReactElement {
  return <CodeBlock title="session.ts" code={code} lineNumbers marked={[3]} />;
}
