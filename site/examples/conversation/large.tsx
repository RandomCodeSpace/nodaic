import { Conversation, Message } from '@nodaic/chat';
import { Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './conversation.css';

export default function Large(): ReactElement {
  return (
    <div className="example-conversation example-conversation-long">
      <Conversation label="Conversation about bread" size="large">
        <Message from="user" author="You">
          Why did my bread stay flat?
        </Message>
        <Message from="assistant" author="Assistant">
          <Prose size="large">
            <p>
              Most often the dough was too cold. Yeast works slowly below 20 degrees, so the dough needs more
              time than the recipe says.
            </p>
            <p>Wait until the dough is two times as high. Then bake it at once.</p>
          </Prose>
        </Message>
      </Conversation>
    </div>
  );
}
