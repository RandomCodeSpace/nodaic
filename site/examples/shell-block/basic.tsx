import { ShellBlock } from '@nodaic/ui';
import type { ReactElement } from 'react';

const status = ` M src/reports/total.ts
?? src/reports/total.test.ts`;

const tests = `src/reports/total.test.ts: 4 passed
src/reports/invoice.test.ts: 11 passed`;

export default function Session(): ReactElement {
  return (
    <ShellBlock
      label="The check of the report"
      copyAll
      entries={[
        { command: 'git status --short', output: status },
        { command: 'pnpm vitest run src/reports --reporter dot --max-workers 2', output: tests },
        { command: 'git add src/reports' },
      ]}
    />
  );
}
