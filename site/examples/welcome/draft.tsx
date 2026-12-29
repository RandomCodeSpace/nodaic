import { Composer, Prompts } from '@nodaic/chat';
import { Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const ideas = [
  { value: 'Summarise the changes of this week.', label: 'Changes of this week' },
  { value: 'Which certificates end soon?', label: 'Certificates' },
];

export default function Draft(): ReactElement {
  const [text, setText] = useState('');
  return (
    <Stack align="stretch">
      <Prompts title="Start with" options={ideas} onSelect={setText} />
      <Composer label="First message" value={text} onValueChange={setText} onSend={() => setText('')} />
    </Stack>
  );
}
