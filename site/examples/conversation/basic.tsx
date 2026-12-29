import { Conversation, Message } from '@nodaic/chat';
import { Avatar } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './conversation.css';

export default function Question(): ReactElement {
  return (
    <div className="example-conversation">
      <Conversation label="Conversation about an invoice">
        <Message from="user" author="Amara Diallo" avatar={<Avatar name="Amara Diallo" />}>
          <p>Is invoice INV-2041 paid?</p>
        </Message>
        <Message from="assistant" author="Assistant" time={<time dateTime="2026-12-29T09:12">09:12</time>}>
          <p>Yes. The payment of 142.80 EUR arrived on 28 December.</p>
        </Message>
      </Conversation>
    </div>
  );
}
