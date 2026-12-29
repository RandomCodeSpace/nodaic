import { Composer } from '@nodaic/chat';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Ask(): ReactElement {
  const [sent, setSent] = useState('nothing');
  return (
    <>
      <Composer label="Question" placeholder="Ask about your projects" onSend={setSent} />
      <Text tone="neutral" aria-live="polite">
        Sent: {sent}
      </Text>
    </>
  );
}
