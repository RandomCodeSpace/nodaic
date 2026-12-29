import { Steps } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Setup(): ReactElement {
  return (
    <Steps
      aria-label="Set up a project"
      direction="column"
      options={[
        { label: 'Connect the repository', state: 'done' },
        { label: 'Add the secrets', state: 'current' },
        { label: 'Start the first run', state: 'open' },
      ]}
    />
  );
}
