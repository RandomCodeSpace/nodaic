import { Button, Rows, Text, type RowButtons, type RowItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

const orders: RowItem[] = [
  {
    id: 'shelves',
    title: 'New shelves',
    state: { tone: 'attention', label: 'Needs you', text: 'warehouse' },
    strong: true,
    wide: {
      lines: [[{ text: 'Which color do they get?', tone: 'attention', strong: true }], 'White, grey or oak'],
      end: ['€ 1,240', '6 parts'],
    },
  },
  {
    id: 'lamps',
    title: 'Lamps for the hall',
    state: { tone: 'work', label: 'On its way', text: 'hall' },
    meter: {
      states: [
        { value: 'here', label: 'here', tone: 'success' },
        { value: 'open', label: 'open', tone: 'neutral' },
      ],
      items: ['here', 'here', 'here', 'open', 'open'],
      text: '3 of 5',
    },
    wide: {
      lines: [[{ text: 'Two are late', tone: 'work', strong: true }, ', the rest is here']],
      end: ['€ 310', '5 parts'],
    },
  },
  { id: 'paint', title: 'Paint', detail: 'office', wide: { lines: ['It came on Monday.'], end: ['€ 86'] } },
];

export default function Orders(): ReactElement {
  const [open, setOpen] = useState<string>();
  const [answer, setAnswer] = useState<string>();
  const buttonsOf = (id: string): RowButtons =>
    id === 'shelves'
      ? (answer ?? [
          { value: 'White', label: 'White' },
          { value: 'Oak', label: 'Oak' },
        ])
      : undefined;
  return (
    <div className="example-rows-window">
      <div className="example-rows-page" data-open={open === undefined ? undefined : ''}>
        <Rows
          label="Orders"
          rows={orders}
          current={open}
          onOpen={setOpen}
          wide={open === undefined ? 240 : undefined}
          buttonsOf={buttonsOf}
          onAction={setAnswer}
        />
        {open === undefined ? null : (
          <div className="example-rows-content">
            <Text>{orders.find(({ id }) => id === open)?.title}</Text>
            <Button onClick={() => setOpen(undefined)}>All orders</Button>
          </div>
        )}
      </div>
    </div>
  );
}
