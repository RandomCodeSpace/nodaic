import { Composer, Conversation, Message, type ConversationControl } from '@nodaic/chat';
import { Button } from '@nodaic/ui';
import { memo, useRef, useState, type ReactElement } from 'react';
import './conversation.css';

const Entry = memo(function Entry({ number }: { number: number }): ReactElement {
  const own = number % 2 === 0;
  return (
    <Message from={own ? 'user' : 'assistant'} author={own ? 'You' : 'Assistant'}>
      <p>{own ? `What happened on day ${number}?` : `Day ${number - 1} had no fault, and 12 tests ran.`}</p>
    </Message>
  );
});

export default function Dock(): ReactElement {
  const control = useRef<ConversationControl>(null);
  const [first, setFirst] = useState(20);
  const [sent, setSent] = useState<readonly string[]>([]);
  return (
    <div className="example-conversation example-conversation-long">
      <Conversation
        label="Reports of each day"
        control={control}
        start={
          first > 0 ? (
            <Button size="small" onClick={() => setFirst(first - 10)}>
              Load older messages
            </Button>
          ) : null
        }
        dock={
          <Composer
            label="Question about a day"
            placeholder="Ask about a day"
            onSend={(text) => {
              setSent([...sent, text]);
              control.current?.toEnd();
            }}
          />
        }
      >
        {Array.from({ length: 30 - first }, (_, index) => (
          <Entry key={first + index} number={first + index} />
        ))}
        {sent.map((text, index) => (
          <Message key={`${String(index)} ${text}`} from="user" author="You" state="sending">
            {text}
          </Message>
        ))}
      </Conversation>
    </div>
  );
}
