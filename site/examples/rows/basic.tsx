import { CheckIcon, EditIcon, FolderIcon, Rows, type RowItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

const minute = 60_000;
const start = Date.now();
const orders: RowItem[] = [
  {
    id: 'gateway',
    title: 'Move the queue to the new gateway',
    tile: { text: 'G', series: 1 },
    detail: [{ text: 'gateway' }, { text: 'Needs an answer', tone: 'attention' }],
    since: start - minute,
    look: 'strong',
  },
  {
    id: 'report',
    title: 'Write the report for March',
    tile: { text: 'R', series: 3 },
    detail: [{ text: 'reports' }, { text: 'Runs', live: true }],
    since: start - 4 * minute,
    signs: [{ icon: <EditIcon />, label: 'Draft' }],
  },
  {
    id: 'stock',
    title: 'Count the stock',
    tile: { icon: <FolderIcon />, series: 5 },
    detail: 'warehouse',
    since: start - 300 * minute,
    look: 'quiet',
    fresh: 'Not read',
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
          { value: 'done', label: 'Done', icon: <CheckIcon /> },
          { value: 'remove', label: 'Remove', danger: true },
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
