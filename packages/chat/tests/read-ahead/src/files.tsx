import { CodeView, Progress } from '@nodaic/ui';
import type { ReactElement } from 'react';

/** Nobody reads this ahead. */
export default function Files(): ReactElement {
  return (
    <section aria-label="Files">
      <CodeView label="a.ts" code="const a = 1;" />
      <Progress label="Loaded" value={90} />
    </section>
  );
}
