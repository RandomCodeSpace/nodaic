import { Table, type Column } from '@nodaic/ui';
import type { ReactElement } from 'react';

interface Month {
  name: string;
  hours: number;
  builds: number;
  minutes: number;
  storage: number;
  total: number;
}

const months: readonly Month[] = [
  { name: 'November', hours: 1204, builds: 3110, minutes: 48_200, storage: 1210, total: 2384 },
  { name: 'December', hours: 980, builds: 2704, minutes: 41_050, storage: 1275, total: 2107 },
];

const number = (header: string, key: Exclude<keyof Month, 'name'>): Column<Month> => ({
  key,
  header,
  cell: (month) => month[key].toLocaleString('en'),
  numeric: true,
});

const columns: readonly Column<Month>[] = [
  { key: 'name', header: 'Month', cell: (month) => month.name },
  number('Hours', 'hours'),
  number('Builds', 'builds'),
  number('Build minutes', 'minutes'),
  number('Storage in GB', 'storage'),
  number('Total in EUR', 'total'),
];

export default function Costs(): ReactElement {
  return (
    <Table
      caption="Costs"
      showCaption
      size="small"
      columns={columns}
      rows={months}
      rowKey={(row) => row.name}
    />
  );
}
