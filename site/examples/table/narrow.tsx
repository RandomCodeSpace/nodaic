import { Table, type Column } from '@nodaic/ui';
import type { ReactElement } from 'react';

interface File {
  name: string;
  owner: string;
  changed: string;
  size: string;
}

const files: readonly File[] = [
  { name: 'report.pdf', owner: 'Amara Diallo', changed: '12 December', size: '1.2 MB' },
  { name: 'budget.xlsx', owner: 'Jon Bell', changed: '3 December', size: '84 kB' },
];

const columns: readonly Column<File>[] = [
  { key: 'name', header: 'File', cell: (file) => file.name },
  { key: 'owner', header: 'Owner', cell: (file) => file.owner, from: 's' },
  { key: 'changed', header: 'Changed', cell: (file) => file.changed, from: 'm' },
  { key: 'size', header: 'Size', cell: (file) => file.size, numeric: true },
];

export default function Files(): ReactElement {
  return <Table caption="Files" columns={columns} rows={files} rowKey={(file) => file.name} />;
}
