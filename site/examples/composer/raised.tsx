import { Composer } from '@nodaic/chat';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Raised(): ReactElement {
  const [sent, setSent] = useState('nothing');
  return (
    <>
      <Composer
        raised
        label="Message to the assistant"
        placeholder="Ask about your projects"
        onSend={setSent}
      />
      <Text>Sent: {sent}</Text>
    </>
  );
}
