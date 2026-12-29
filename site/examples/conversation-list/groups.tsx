import { ConversationList } from '@nodaic/chat';
import { useState, type ReactElement } from 'react';

const items = [
  { id: 'billing-1', title: 'Why did run 1481 fail?' },
  { id: 'billing-2', title: 'Session time' },
  { id: 'mobile-1', title: 'Crash at the start' },
];

export default function ByProject(): ReactElement {
  const [current, setCurrent] = useState('billing-1');
  return (
    <ConversationList
      label="Conversations by project"
      current={current}
      onSelect={setCurrent}
      items={items}
      group={(item) => (item.id.startsWith('billing') ? 'billing-service' : 'mobile-app')}
    />
  );
}
