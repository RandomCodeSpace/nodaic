import { DataTable, type DataColumn } from '@nodaic/table';
import { CopyIcon, EditIcon, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

interface Invoice {
  id: string;
  customer: string;
  amount: number;
}

const invoices: readonly Invoice[] = [
  { id: 'INV-2041', customer: 'Harbor GmbH', amount: 142.8 },
  { id: 'INV-2042', customer: 'Nordwind AB', amount: 89.5 },
  { id: 'INV-2043', customer: 'Atelier Sud', amount: 310 },
];

const columns: readonly DataColumn<Invoice>[] = [
  { key: 'id', header: 'Invoice', value: (row) => row.id, cell: (row) => row.id },
  { key: 'customer', header: 'Customer', value: (row) => row.customer, cell: (row) => row.customer },
  {
    key: 'amount',
    header: 'EUR',
    numeric: true,
    value: (row) => row.amount,
    cell: (row) => row.amount.toFixed(2),
  },
];

export default function Invoices(): ReactElement {
  const [selected, setSelected] = useState<readonly string[]>(['INV-2041']);
  const [last, setLast] = useState('None');
  return (
    <>
      <DataTable
        caption="Invoices"
        columns={columns}
        rows={invoices}
        rowKey={(row) => row.id}
        selectable
        selected={selected}
        onSelectedChange={setSelected}
        actions={(row) => [
          { label: 'Edit', icon: <EditIcon />, onSelect: () => setLast(`Edit ${row.id}`) },
          { label: 'Copy', icon: <CopyIcon />, onSelect: () => setLast(`Copy ${row.id}`) },
          { label: 'Delete', danger: true, onSelect: () => setLast(`Delete ${row.id}`) },
        ]}
        pageSize={10}
      />
      <Text aria-live="polite">Last action: {last}</Text>
    </>
  );
}
