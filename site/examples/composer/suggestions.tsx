import { Composer, Suggestions } from '@nodaic/chat';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Commands(): ReactElement {
  const [sent, setSent] = useState('nothing');
  return (
    <>
      <Suggestions
        triggers={[
          {
            char: '/',
            label: 'Commands',
            options: [
              { value: 'summary', label: 'Summary', detail: 'of this run' },
              { value: 'compare', label: 'Compare', detail: 'with the last run' },
            ],
          },
          {
            char: '@',
            label: 'People',
            options: [
              { value: 'amara', label: 'Amara Diallo' },
              { value: 'jon', label: 'Jon Bell' },
            ],
          },
        ]}
      >
        <Composer label="Comment" placeholder="Type / or @" onSend={setSent} />
      </Suggestions>
      <Text tone="neutral" aria-live="polite">
        Sent: {sent}
      </Text>
    </>
  );
}
