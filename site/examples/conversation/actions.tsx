import { Conversation, Message, MessageActions, type Opinion } from '@nodaic/chat';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './conversation.css';

const answer = 'Run pnpm build and then pnpm publish.';

export default function Actions(): ReactElement {
  const [opinion, setOpinion] = useState<Opinion | null>(null);
  const [asked, setAsked] = useState(1);
  return (
    <div className="example-conversation example-conversation-short">
      <Conversation label="Answer with buttons">
        <Message
          from="assistant"
          author="Assistant"
          actions={
            <MessageActions
              copy={answer}
              value={opinion}
              onValueChange={setOpinion}
              onAgain={() => setAsked(asked + 1)}
            />
          }
        >
          <p>{answer}</p>
          <Text size="s" tone="neutral">
            Answer number {asked}
          </Text>
        </Message>
      </Conversation>
    </div>
  );
}
