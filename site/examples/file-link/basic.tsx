import { FileLink, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Files(): ReactElement {
  return (
    <Text>
      The sum is in <FileLink path="src/total.ts" href="#total" />, and{' '}
      <FileLink path="src/reports/monthly/credit-note-report.test.tsx" href="#test" /> tests it.
    </Text>
  );
}
