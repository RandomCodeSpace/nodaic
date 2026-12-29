import { Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Notes(): ReactElement {
  return (
    <Prose>
      <h2>Version 2.4.0</h2>
      <p>
        This release makes the <strong>sign-in</strong> faster and corrects two faults.
      </p>
      <ul>
        <li>A session now ends after 30 minutes.</li>
        <li>
          The setting <code>minutes</code> changes this time.
        </li>
      </ul>
    </Prose>
  );
}
