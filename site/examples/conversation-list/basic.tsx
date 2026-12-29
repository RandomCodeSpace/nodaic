import { ConversationList } from '@nodaic/chat';
import { useState, type ReactElement } from 'react';

const items = [
  { id: 'run', title: 'Why did run 1481 fail?', time: Date.UTC(2026, 11, 29, 12) },
  { id: 'notes', title: 'Release notes for 2.4.0', time: Date.UTC(2026, 11, 28, 12) },
  { id: 'costs', title: 'Costs of the build machines', time: Date.UTC(2026, 11, 12, 12) },
];

export default function Earlier(): ReactElement {
  const [current, setCurrent] = useState('run');
  return (
    <ConversationList
      label="Earlier conversations"
      items={items}
      current={current}
      onSelect={setCurrent}
      now={Date.UTC(2026, 11, 29, 12)}
    />
  );
}
