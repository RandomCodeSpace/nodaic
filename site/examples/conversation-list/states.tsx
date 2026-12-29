import { ConversationList } from '@nodaic/chat';
import { useState, type ReactElement } from 'react';

export default function Waiting(): ReactElement {
  const [current, setCurrent] = useState<'a' | 'b' | 'c'>('c');
  return (
    <ConversationList
      label="Conversations with a state"
      current={current}
      onSelect={setCurrent}
      items={[
        { id: 'a', title: 'Check the certificates', state: { tone: 'info', label: 'Answer is ready' } },
        { id: 'b', title: 'Move the database', state: { tone: 'danger', label: 'Failed' } },
        { id: 'c', title: 'Names of the services' },
      ]}
    />
  );
}
