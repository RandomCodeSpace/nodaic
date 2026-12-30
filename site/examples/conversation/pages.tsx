import {
  Composer,
  ConversationPages,
  Message,
  type ConversationPagesControl,
  type PageItem,
  type ReadPage,
} from '@nodaic/chat';
import { Button } from '@nodaic/ui';
import { memo, useRef, useState, type ReactElement } from 'react';
import './conversation.css';

interface Report extends PageItem {
  text: string;
  own: boolean;
}

// An application has these on its server.
const reports: readonly Report[] = Array.from({ length: 2000 }, (_, index) => {
  const day = Math.floor(index / 2) + 1;
  const own = index % 2 === 0;
  return {
    id: `report-${String(index)}`,
    own,
    text: own
      ? `What happened on day ${String(day)}?`
      : `Day ${String(day)} had no fault, and ${String(12 + (day % 9))} tests ran.`,
  };
});

const read: ReadPage<Report> = async ({ at, before, after, around, limit }) => {
  await new Promise((done) => setTimeout(done, 300));
  const place = reports.findIndex(({ id }) => id === (before ?? after ?? around));
  let from = 0;
  if (at === 'end') from = reports.length - limit;
  else if (before) from = place - limit;
  else if (after) from = place + 1;
  else if (around) from = place - Math.floor(limit / 2);
  const to = before ? place : Math.max(from, 0) + limit;
  const items = reports.slice(Math.max(from, 0), to);
  return { items, older: from > 0, newer: to < reports.length };
};

const Row = memo(function Row({ id, text, own }: Report): ReactElement {
  return (
    <Message id={id} from={own ? 'user' : 'assistant'} author={own ? 'You' : 'Assistant'}>
      <p>{text}</p>
    </Message>
  );
});

export default function Pages(): ReactElement {
  const control = useRef<ConversationPagesControl<Report>>(null);
  const [sent, setSent] = useState<readonly Report[]>([]);
  return (
    <div className="example-conversation example-conversation-long">
      <ConversationPages
        label="Messages about the days"
        memory="reports"
        read={read}
        live={sent}
        control={control}
        start={<p>The first report is of day 1.</p>}
        dock={
          <Composer
            label="Question about a day"
            placeholder="Ask about a day"
            start={
              <Button size="small" onClick={() => void control.current?.goTo('report-1000')}>
                Go to day 501
              </Button>
            }
            onSend={(text) => {
              setSent([...sent, { id: `sent-${String(sent.length)}`, own: true, text }]);
              control.current?.toEnd();
            }}
          />
        }
      >
        {(items) => items.map((item) => <Row key={item.id} {...item} />)}
      </ConversationPages>
    </div>
  );
}
