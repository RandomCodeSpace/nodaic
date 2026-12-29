import { Conversation, Message, type ConversationControl } from '@nodaic/chat';
import { Button, Stack } from '@nodaic/ui';
import { useId, useRef, type ReactElement } from 'react';
import './conversation.css';

const facts = [
  'The parcel left the building on Monday.',
  'The address had no number, so it came back.',
  'We found the number in the last order.',
  'It left again on Thursday.',
  'It arrived on Friday, and Jon signed for it.',
];

export default function GoTo(): ReactElement {
  const control = useRef<ConversationControl>(null);
  const id = useId();
  return (
    <>
      <Stack direction="row" gap="s" wrap>
        <Button onClick={() => control.current?.goTo(document.getElementById(`${id}-1`))}>
          Why did it come back?
        </Button>
        <Button onClick={() => control.current?.goTo(document.getElementById(`${id}-4`))}>Who has it?</Button>
      </Stack>
      <div className="example-conversation">
        <Conversation label="The way of a parcel" control={control}>
          {facts.map((fact, index) => (
            <Message key={fact} from="assistant" author="Assistant">
              <p id={`${id}-${String(index)}`}>{fact}</p>
            </Message>
          ))}
        </Conversation>
      </div>
    </>
  );
}
