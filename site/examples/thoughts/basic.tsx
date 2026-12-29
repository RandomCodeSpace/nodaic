import { Thoughts } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Answer(): ReactElement {
  return (
    <Thoughts
      steps={[
        { id: 'search', title: 'Search the invoices', state: 'done', time: '0.6 s' },
        { id: 'sum', title: 'Add the amounts', state: 'running' },
        { id: 'write', title: 'Write the answer', state: 'waiting' },
      ]}
    />
  );
}
