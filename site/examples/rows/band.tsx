import { Rows, RowsBand, type RowItem, type RowsBandItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

const orders: RowItem[] = [
  {
    id: 'shelves',
    title: 'New shelves',
    detail: 'warehouse',
    wide: { lines: ['Two are late'], end: ['€ 1,240'] },
  },
  {
    id: 'lamps',
    title: 'Lamps for the hall',
    detail: 'hall',
    wide: { lines: ['On the way'], end: ['€ 310'] },
  },
  { id: 'paint', title: 'Paint', detail: 'office', wide: { lines: ['It came on Monday.'], end: ['€ 86'] } },
];

const next: RowsBandItem[] = [
  { id: 'paper', title: 'Paper', detail: 'office', beside: 'Thu 09:00', end: 'in 2 days' },
  { id: 'coffee', title: 'Coffee', detail: 'kitchen', beside: 'Mon 09:00', end: 'in 6 days' },
];

export default function OrdersAndNext(): ReactElement {
  const [open, setOpen] = useState<string>();
  return (
    <div className="example-rows-window">
      <div className="example-rows-page" data-band="">
        <Rows label="Orders" rows={orders} current={open} onOpen={setOpen} wide={240} />
        <RowsBand label="Next orders" rows={next} onOpen={setOpen} wide={240} />
      </div>
    </div>
  );
}
