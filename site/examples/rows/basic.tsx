import { CheckIcon, EditIcon, FolderIcon, Rows, type RowItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

const minute = 60_000;
const start = Date.now();
const orders: RowItem[] = [
  {
    id: 'gateway',
    title: 'Move the queue to the new gateway',
    tile: { text: 'G', series: 1, label: 'gateway' },
    state: { tone: 'attention', label: 'Needs an answer', text: 'Which queue may stop first?' },
    since: start - minute,
    strong: true,
  },
  {
    id: 'report',
    title: 'Write the report for March',
    tile: { text: 'R', series: 3, label: 'reports' },
    state: { tone: 'work', label: 'Works', text: 'Reading', more: 'sales/march.csv' },
    since: start - 4 * minute,
    meter: {
      states: [
        { value: 'done', label: 'done', tone: 'success' },
        { value: 'works', label: 'works', tone: 'work' },
        { value: 'open', label: 'open', tone: 'neutral' },
      ],
      items: ['done', 'done', 'works', 'open'],
      text: '2 of 4',
    },
  },
  {
    id: 'stock',
    title: 'Count the stock',
    tile: { icon: <FolderIcon />, series: 5 },
    detail: 'warehouse',
    since: start - 300 * minute,
    signs: [
      { icon: <EditIcon />, label: 'Draft' },
      { text: '+2', label: 'Two more people' },
    ],
  },
];

export default function Threads(): ReactElement {
  const [open, setOpen] = useState('report');
  const [rows, setRows] = useState(orders);
  return (
    <div className="example-rows">
      <Rows
        label="Threads"
        rows={rows}
        current={open}
        onOpen={setOpen}
        empty="No threads yet."
        actions={() => [
          { value: 'done', label: 'Done', icon: <CheckIcon />, inRow: true },
          { value: 'remove', label: 'Remove', danger: true, group: true },
        ]}
        onAction={(_, id) => setRows(rows.filter((row) => row.id !== id))}
        rename={{
          label: 'Name of the thread',
          onRename: (title, id) =>
            setRows(
              rows.map((row) => (row.id === id && title !== '' ? Object.assign({}, row, { title }) : row)),
            ),
        }}
      />
    </div>
  );
}
