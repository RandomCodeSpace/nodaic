import { Checkbox, Table, type Column } from '@nodaic/ui';
import type { ReactElement } from 'react';

const files = [
  { name: 'report.pdf', size: '2.4 MB' },
  { name: 'log.txt', size: '18 kB' },
];

const columns: Column<(typeof files)[number]>[] = [
  {
    key: 'chosen',
    header: 'Chosen',
    cell: ({ name }) => <Checkbox aria-label={`Download ${name}`} name="file" value={name} />,
  },
  { key: 'name', header: 'Name', cell: (file) => file.name },
  { key: 'size', header: 'Size', cell: (file) => file.size, numeric: true },
];

export default function Files(): ReactElement {
  return <Table caption="Files to download" rows={files} rowKey={(file) => file.name} columns={columns} />;
}
