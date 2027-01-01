import { CheckIcon, Rows, type RowItem, type RowsControl } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';
import './rows.css';

const orders: RowItem[] = [
  'Move the queue to the new gateway',
  'Write the report for March',
  'Count the stock',
  'Answer the letter of the bank',
  'Order the new shelves',
].map((title, at) => ({ id: String(at), title, detail: at % 2 ? 'office' : 'warehouse' }));

export default function Leave(): ReactElement {
  const [done, setDone] = useState<readonly string[]>([]);
  const list = useRef<RowsControl>(null);
  const finish = (id: string): void => {
    list.current?.leave(id, {
      text: 'Done',
      onUndo: () => setDone((all) => all.filter((one) => one !== id)),
    });
    setDone((all) => [...all, id]);
  };
  return (
    <div className="example-rows">
      <Rows
        label="Orders"
        control={list}
        rows={orders.filter(({ id }) => !done.includes(id))}
        empty="No orders."
        actions={() => [{ value: 'done', label: 'Done', icon: <CheckIcon />, inRow: true }]}
        onAction={(_, id) => finish(id)}
      />
    </div>
  );
}
