import { Conversation, FileCard, Message } from '@nodaic/chat';
import type { ReactElement } from 'react';
import './conversation.css';

export default function Files(): ReactElement {
  return (
    <div className="example-conversation">
      <Conversation label="Message with a file">
        <Message from="system">Amara Diallo joined.</Message>
        <Message
          from="user"
          author="Amara Diallo"
          attachments={<FileCard name="budget-2027.xlsx" size={84_000} />}
        >
          <p>Find the three largest costs.</p>
        </Message>
      </Conversation>
    </div>
  );
}
