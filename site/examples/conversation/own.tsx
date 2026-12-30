import { Composer, Conversation, Message } from '@nodaic/chat';
import { memo, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import './conversation.css';

const Entry = memo(function Entry({ text, own }: { text: string; own: boolean }): ReactElement {
  return (
    <Message from={own ? 'user' : 'assistant'} author={own ? 'You' : 'Assistant'}>
      <p>{text}</p>
    </Message>
  );
});

const first = Array.from({ length: 12 }, (_, index) =>
  index % 2 === 0 ? `What happened on day ${String(index / 2 + 1)}?` : 'It had no fault, and 12 tests ran.',
);

export default function Own(): ReactElement {
  const view = useRef<HTMLElement>(null);
  const [messages, setMessages] = useState<readonly string[]>(first);
  const [atEnd, setAtEnd] = useState(true);

  // Here, the list goes to its end only when a message comes in. An application can have a rule of its own.
  useLayoutEffect(() => {
    if (view.current && messages.length > 0) view.current.scrollTop = view.current.scrollHeight;
  }, [messages]);

  return (
    <div className="example-conversation example-conversation-long">
      <Conversation
        place="own"
        label="Report with its own place"
        scrollRef={view}
        atEnd={atEnd}
        onToEnd={() => view.current?.scrollTo({ top: view.current.scrollHeight })}
        onScroll={({ currentTarget: box }) =>
          setAtEnd(box.scrollHeight - box.scrollTop - box.clientHeight < 32)
        }
        dock={
          <Composer
            label="Question about a day"
            placeholder="Ask about a day"
            onSend={(text) => setMessages([...messages, text, 'I look at it.'])}
          />
        }
      >
        {messages.map((text, index) => (
          <Entry key={`${String(index)} ${text}`} text={text} own={index % 2 === 0} />
        ))}
      </Conversation>
    </div>
  );
}
