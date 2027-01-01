import { Composer } from '@nodaic/chat';
import { Conversation, type Entry } from '@nodaic/chat/next';
import { markdown } from '@nodaic/chat/markdown';
import { createTexts } from '@nodaic/ui';
import { useEffect, useRef, useState, type ReactElement } from 'react';
import './conversation-data.css';

const answer =
  'The gateway has **three** queues. Two of them can stop now:\n\n1. `letters` has no work after 18:00.\n2. `reports` runs again tomorrow.\n\nThe third one, `orders`, must not stop.';

// Outside of the component: a new word draws only the answer, and not your page.
const texts = createTexts();

export default function Growing(): ReactElement {
  const [entries, setEntries] = useState<readonly Entry[]>([
    { kind: 'answer', id: 'hello', text: 'Ask about the queues.' },
  ]);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  const send = (text: string): void => {
    clearInterval(timer.current);
    const id = String(entries.length);
    setEntries([
      ...entries,
      { kind: 'user', id: `user ${id}`, text },
      { kind: 'answer', id, text: texts.of(id) },
    ]);
    // Your server sends these pieces.
    const pieces = answer.split(/(?<= )/);
    timer.current = setInterval(() => {
      const next = pieces.shift();
      if (next !== undefined) texts.append(id, next);
      else {
        texts.end(id);
        clearInterval(timer.current);
      }
    }, 60);
  };
  return (
    <div className="example-conversation-data">
      <Conversation
        label="Queues"
        entries={entries}
        format={markdown}
        dock={<Composer label="Message" placeholder="Ask a question" onSend={send} />}
      />
    </div>
  );
}
