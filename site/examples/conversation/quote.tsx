import { Composer, Conversation, Message, SelectionBar } from '@nodaic/chat';
import { Text } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';
import './conversation.css';

export default function Quote(): ReactElement {
  const list = useRef<HTMLElement>(null);
  const [quote, setQuote] = useState('');
  return (
    <div className="example-conversation example-conversation-long">
      <Conversation label="Conversation about a trip" scrollRef={list}>
        <Message from="assistant" author="Assistant">
          <p>The train leaves at 9:12 from platform 4. The bus needs 20 minutes more, but it costs half.</p>
        </Message>
      </Conversation>
      <SelectionBar
        within={list}
        copy
        actions={[{ label: 'Quote', onSelect: ({ text }) => setQuote(text) }]}
      />
      <Composer
        label="Answer about the trip"
        placeholder="Select a text above, then press Quote"
        above={quote ? <Text tone="neutral">“{quote}”</Text> : null}
        onSend={() => setQuote('')}
      />
    </div>
  );
}
