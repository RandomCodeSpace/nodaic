import { Thoughts } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Failed(): ReactElement {
  return (
    <Thoughts
      label="Publish"
      steps={[
        { id: 'build', title: 'Build the package', state: 'done' },
        {
          id: 'publish',
          title: 'Publish the package',
          state: 'failed',
          detail: <p>The token is too old. Make a new token and try again.</p>,
          open: true,
        },
      ]}
    />
  );
}
