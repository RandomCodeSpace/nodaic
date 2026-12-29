import { Button, Table, Text, type Column } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

interface Invoice {
  id: string;
  amount: string;
}

const invoices: readonly Invoice[] = [
  { id: 'INV-2041', amount: '120.00' },
  { id: 'INV-2042', amount: '89.50' },
];

function columns(choose: (id: string) => void): readonly Column<Invoice>[] {
  return [
    {
      key: 'id',
      header: 'Invoice',
      cell: (invoice) => (
        <Button variant="quiet" size="small" onClick={() => choose(invoice.id)}>
          {invoice.id}
        </Button>
      ),
    },
    { key: 'amount', header: 'EUR', cell: (invoice) => invoice.amount, numeric: true },
  ];
}

export default function Invoices(): ReactElement {
  const [current, setCurrent] = useState('INV-2041');
  return (
    <>
      <Table
        caption="Invoices"
        columns={columns(setCurrent)}
        rows={invoices}
        rowKey={(invoice) => invoice.id}
        current={current}
      />
      <Text>Details of {current}</Text>
    </>
  );
}
