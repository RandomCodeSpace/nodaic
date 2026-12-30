import { Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Question(): ReactElement {
  return (
    <Prose strong>
      <p>
        Must <code>pnpm build</code> run before the <a href="#release">release</a>, or is the last build
        sufficient?
      </p>
    </Prose>
  );
}
