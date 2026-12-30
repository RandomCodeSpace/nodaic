import { Conversation, Message, MessageActions } from '@nodaic/chat';
import { EditIcon, IconButton } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './conversation.css';

const letter = Array.from({ length: 14 }, (_, index) => `Line ${String(index + 1)} of the letter`);

export default function Quiet(): ReactElement {
  return (
    <div className="example-conversation example-conversation-long">
      <Conversation label="Conversation about a letter">
        <Message
          from="user"
          author="You"
          cut
          actions={
            <MessageActions copy={letter.join('\n')}>
              <IconButton label="Edit the letter" disabled reason="The answer uses it now">
                <EditIcon />
              </IconButton>
            </MessageActions>
          }
          actionsPlace="over"
        >
          {letter.map((line) => (
            <p key={line}>{line}</p>
          ))}
        </Message>
        <Message
          from="assistant"
          author="Assistant"
          actions={<MessageActions copy="The letter has no date." onAgain={() => undefined} />}
          actionsPlace="over"
        >
          <p>The letter has no date.</p>
        </Message>
        <Message from="user" author="You" state="sending">
          Write the date of today.
        </Message>
      </Conversation>
    </div>
  );
}
