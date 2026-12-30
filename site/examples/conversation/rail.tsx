import { Conversation, Message, MessageRail, type RailPreview } from '@nodaic/chat';
import { Button, Dialog } from '@nodaic/ui';
import { memo, type ReactElement } from 'react';
import './conversation.css';

const days = Array.from({ length: 24 }, (_, index) => ({
  id: `question-${String(index + 1)}`,
  text: `What happened on day ${String(index + 1)}?`,
  answer: `Day ${String(index + 1)} had no fault. All 12 tests ran, and the slowest one took 4 seconds.`,
}));

const answers = new Map(days.map(({ id, answer }) => [id, answer]));
/** The rail asks only for the card that opens. */
const preview = (id: string): RailPreview => ({ reply: answers.get(id) });

const Day = memo(function Day({ id, text, answer }: (typeof days)[number]): ReactElement {
  return (
    <>
      <Message id={id} from="user" author="You">
        <p>{text}</p>
      </Message>
      <Message from="assistant" author="Assistant">
        <p>{answer}</p>
      </Message>
    </>
  );
});

export default function Report(): ReactElement {
  return (
    <Dialog trigger={<Button>Open the report</Button>} title="Report" size="full">
      <div className="example-conversation example-conversation-window">
        <Conversation label="Report of each day" rail={<MessageRail messages={days} preview={preview} />}>
          {days.map((day) => (
            <Day key={day.id} {...day} />
          ))}
        </Conversation>
      </div>
    </Dialog>
  );
}
