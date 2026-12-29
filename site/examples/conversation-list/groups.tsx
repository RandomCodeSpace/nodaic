import { ConversationList } from '@nodaic/chat';
import type { ReactElement } from 'react';

const items = [
  { id: 'billing-1', title: 'Why did run 1481 fail?' },
  { id: 'billing-2', title: 'Session time' },
  { id: 'mobile-1', title: 'Crash at the start' },
];

export default function ByProject(): ReactElement {
  return (
    <ConversationList
      label="Conversations by project"
      items={items}
      group={(item) => (item.id.startsWith('billing') ? 'billing-service' : 'mobile-app')}
    />
  );
}
