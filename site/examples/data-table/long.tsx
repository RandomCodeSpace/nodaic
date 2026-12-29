import { DataTable, type DataColumn } from '@nodaic/table';
import type { ReactElement } from 'react';

interface Entry {
  name: string;
  size: number;
}

const files: readonly Entry[] = Array.from({ length: 10_000 }, (_, index) => ({
  name: `logs/run-${String(index + 1)}.log`,
  size: ((index * 7919) % 900) + 12,
}));

const columns: readonly DataColumn<Entry>[] = [
  { key: 'name', header: 'File', value: (file) => file.name, cell: (file) => file.name },
  { key: 'size', header: 'kB', numeric: true, value: (file) => file.size, cell: (file) => file.size },
];

export default function Files(): ReactElement {
  return (
    <DataTable caption="Log files" columns={columns} rows={files} rowKey={(file) => file.name} searchable />
  );
}
