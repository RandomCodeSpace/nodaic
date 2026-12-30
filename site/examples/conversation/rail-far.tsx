import { Conversation, Message, MessageRail, type ConversationControl } from '@nodaic/chat';
import { Button, Dialog } from '@nodaic/ui';
import { memo, useEffect, useRef, useState, type ReactElement } from 'react';
import './conversation.css';

const count = 400;
const inPage = 20;
const days = Array.from({ length: count }, (_, index) => ({
  id: `far-${String(index + 1)}`,
  text: `What happened on day ${String(index + 1)}?`,
  time: `Day ${String(index + 1)}`,
}));

const Day = memo(function Day({ id, text }: (typeof days)[number]): ReactElement {
  return (
    <>
      <Message id={id} from="user" author="You">
        <p>{text}</p>
      </Message>
      <Message from="assistant" author="Assistant">
        <p>No fault. All 12 tests ran, and the slowest one took 4 seconds.</p>
      </Message>
    </>
  );
});

function Report(): ReactElement {
  const control = useRef<ConversationControl>(null);
  const [shown, setShown] = useState<{ first: number; target?: string }>({ first: count - inPage });

  // The messages are in the page now.
  useEffect(() => {
    if (shown.target) control.current?.goTo(document.querySelector(`#${shown.target}`));
  }, [shown]);

  const load = async (id: string, { signal }: { signal: AbortSignal }): Promise<boolean> => {
    // A server needs some time.
    await new Promise((resolve) => setTimeout(resolve, 800));
    if (signal.aborted) return false;
    const index = days.findIndex((day) => day.id === id);
    setShown({ first: Math.max(0, Math.min(index - inPage / 2, count - inPage)), target: id });
    return true;
  };

  return (
    <div className="example-conversation example-conversation-window">
      <Conversation
        control={control}
        label="Report of 400 days"
        rail={<MessageRail messages={days} onGo={load} />}
      >
        {days.slice(shown.first, shown.first + inPage).map((day) => (
          <Day key={day.id} {...day} />
        ))}
      </Conversation>
    </div>
  );
}

export default function Far(): ReactElement {
  return (
    <Dialog trigger={<Button>Open the long report</Button>} title="Report" size="full">
      <Report />
    </Dialog>
  );
}
