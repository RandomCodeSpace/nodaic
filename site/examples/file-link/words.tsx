import { FileLink, Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Places(): ReactElement {
  return (
    <Prose>
      <p>
        The sum is in <FileLink path="src/total.ts" lines="25-30" href="#total" />. Read{' '}
        <FileLink path="docs/report.md" label="the report" href="#report" />, and look at{' '}
        <FileLink path="tmp/log.txt" note="temporary" href="#log" />.
      </p>
    </Prose>
  );
}
