import { Composer } from '@nodaic/chat';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function OneLine(): ReactElement {
  const [sent, setSent] = useState('nothing');
  return (
    <>
      <Text>Sent: {sent}</Text>
      <Composer inline label="Message" placeholder="Write a message" onSend={setSent} />
    </>
  );
}
