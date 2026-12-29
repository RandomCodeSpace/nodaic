import { Steps } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Release(): ReactElement {
  return (
    <Steps
      aria-label="Release"
      options={[
        { label: 'Build', state: 'done' },
        { label: 'Test', state: 'current' },
        { label: 'Review', state: 'open' },
        { label: 'Publish', state: 'open' },
      ]}
    />
  );
}
