import { Steps } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Deploy(): ReactElement {
  return (
    <Steps
      aria-label="Deployment"
      options={[
        { label: 'Build', state: 'done' },
        { label: 'Test', state: 'failed' },
        { label: 'Publish', state: 'open' },
      ]}
    />
  );
}
