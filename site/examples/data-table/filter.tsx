import { DataTable, type DataColumn } from '@nodaic/table';
import type { ReactElement } from 'react';
import { columns, runs, type Run } from './runs.tsx';

const filters = new Map<string, 'choice' | 'text'>([
  ['state', 'choice'],
  ['branch', 'text'],
]);

const filtered: readonly DataColumn<Run>[] = [
  ...columns.map((column) => Object.assign({ filter: filters.get(column.key) }, column)),
  { key: 'day', header: 'Day', from: 'l', filter: 'date', value: (run) => run.day, cell: (run) => run.day },
];

export default function Filtered(): ReactElement {
  return (
    <DataTable
      caption="Runs to filter"
      columns={filtered}
      rows={runs}
      rowKey={(run) => run.id}
      searchable
      defaultSort={[{ key: 'seconds', direction: 'descending' }]}
      pageSize={5}
    />
  );
}
