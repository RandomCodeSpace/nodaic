import { ConversationList } from '@nodaic/chat';
import { useState, type ReactElement } from 'react';

export default function Manage(): ReactElement {
  const [items, setItems] = useState([
    { id: 'backup', title: 'Plan for the backup' },
    { id: 'invoice', title: 'Template of the invoice' },
  ]);
  const [current, setCurrent] = useState<string | undefined>();
  return (
    <ConversationList
      label="Saved conversations"
      current={current}
      onSelect={setCurrent}
      items={items}
      actions={[
        { value: 'rename', label: 'Rename' },
        { value: 'delete', label: 'Delete', danger: true },
      ]}
      onAction={(action, id) =>
        setItems((now) =>
          action === 'delete'
            ? now.filter((item) => item.id !== id)
            : now.map((item) => (item.id === id ? { ...item, title: `${item.title} (new)` } : item)),
        )
      }
    />
  );
}
