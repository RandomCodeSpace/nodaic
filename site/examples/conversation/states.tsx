import { Conversation, Message } from '@nodaic/chat';
import { useState, type ReactElement } from 'react';
import './conversation.css';

export default function States(): ReactElement {
  const [failed, setFailed] = useState(true);
  return (
    <div className="example-conversation example-conversation-long">
      <Conversation label="Answers in four states">
        <Message from="assistant" author="Assistant" state="waiting" />
        <Message from="assistant" author="Assistant" state="growing">
          <p>The build has three steps. First it</p>
        </Message>
        <Message from="assistant" author="Assistant" state="stopped">
          <p>The report of December shows</p>
        </Message>
        <Message
          from="assistant"
          author="Assistant"
          state={failed ? 'failed' : 'waiting'}
          onRetry={() => setFailed(false)}
        />
      </Conversation>
    </div>
  );
}
