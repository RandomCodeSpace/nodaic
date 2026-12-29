import { CopyIcon } from '@nodaic/ui';
import type { ReactElement, RefAttributes } from 'react';
import { DataTable, type DataColumn, type DataTableProps } from '../src/index.ts';

export interface Person {
  id: string;
  name: string;
  city: string | null;
  age: number;
  born: string;
  active: boolean;
}

export const people: readonly Person[] = [
  { id: 'a', name: 'Ada', city: 'London', age: 36, born: '1815-12-10', active: true },
  { id: 'b', name: 'Björn', city: null, age: 9, born: '2017-03-01', active: false },
  { id: 'c', name: 'Chloé', city: 'Paris', age: 51, born: '1975-07-04', active: true },
  { id: 'd', name: 'Dan', city: 'London', age: 9, born: '2017-01-31', active: true },
];

export const columns: readonly DataColumn<Person>[] = [
  { key: 'name', header: 'Name', cell: (row) => row.name, value: (row) => row.name, filter: 'text' },
  { key: 'city', header: 'City', cell: (row) => row.city, value: (row) => row.city, filter: 'choice' },
  {
    key: 'age',
    header: 'Age',
    cell: (row) => row.age,
    value: (row) => row.age,
    numeric: true,
    filter: 'number',
  },
  {
    key: 'born',
    header: 'Born',
    cell: (row) => row.born,
    value: (row) => row.born,
    from: 'l',
    filter: 'date',
  },
];

export const base = {
  caption: 'People',
  columns,
  rows: people,
  rowKey: (row: Person) => row.id,
} satisfies DataTableProps<Person>;

export function many(count: number): readonly Person[] {
  return Array.from({ length: count }, (_, index) => ({
    id: String(index),
    name: `Person ${String(index)}`,
    city: ['London', 'Paris', 'Oslo'][index % 3] ?? null,
    age: (index * 37) % 90,
    born: '2000-01-01',
    active: true,
  }));
}

/** The states of the table. Each one runs through axe and the content policy. */
export const parts: Record<string, ReactElement<RefAttributes<HTMLTableElement>>> = {
  'a long list': (
    <DataTable
      {...base}
      searchable
      selectable
      defaultSelected={['a']}
      current="c"
      defaultSort={[
        { key: 'age', direction: 'ascending' },
        { key: 'name', direction: 'descending' },
      ]}
      detail={(row) => <p>More about {row.name}</p>}
      actions={(row) => [
        { label: `Copy ${row.name}`, icon: <CopyIcon />, onSelect: () => undefined },
        { label: 'Delete', danger: true, onSelect: () => undefined },
      ]}
      exportName="people.csv"
    />
  ),
  pages: <DataTable {...base} showCaption defaultPageSize={2} pageSizes={[2, 10]} />,
  'one page of a server': (
    <DataTable
      {...base}
      total={95}
      page={2}
      pageSize={4}
      searchable
      selectable
      onExport={() => undefined}
      loading
    />
  ),
  loading: <DataTable {...base} rows={[]} loading />,
  'loading again': <DataTable {...base} loading />,
  empty: <DataTable {...base} rows={[]} empty="No people yet." />,
  error: <DataTable {...base} rows={[]} error="The server did not answer." onRetry={() => undefined} />,
};
