import { DataTable, type DataColumn, type DataTableProps } from '../src/index.ts';
import { people, type Person } from './examples.tsx';

const columns = [
  { key: 'name', header: 'Name', cell: (p) => p.name, filter: 'text', value: (p) => p.name },
  { key: 'city', header: 'City', cell: (p) => p.city, filter: 'choice', value: (p) => p.city },
  { key: 'age', header: 'Age', cell: (p) => p.age, filter: 'number', value: (p) => p.age },
  { key: 'born', header: 'Born', cell: (p) => p.born, filter: 'date', value: (p) => p.born },
  { key: 'active', header: <span>Active</span>, name: 'Active', cell: (p) => String(p.active) },
] as const satisfies readonly DataColumn<Person>[];
// @ts-expect-error A filter uses only one of the four supported kinds.
export const unknownFilter: DataColumn<Person> = { ...columns[0], filter: 'email' };
// @ts-expect-error Only the three sizes of a column are available.
export const unknownSize: DataColumn<Person> = { ...columns[0], from: 'xl' };
const props = { caption: 'People', columns, rows: people, rowKey: 'name' } as const satisfies DataTableProps<
  Person,
  typeof columns
>;
<DataTable
  {...props}
  sort={[{ key: 'age', direction: 'descending' }]}
  hiddenColumns={['born']}
  filters={[
    { key: 'age', value: { from: 18 } },
    { key: 'born', value: { to: '2026-01-01' } },
    { key: 'city', value: ['London'] },
    { key: 'name', value: 'A' },
  ]}
  onSortChange={(sort) => {
    const key: (typeof columns)[number]['key'] | undefined = sort[0]?.key;
    return key;
  }}
/>;
<DataTable
  {...props}
  rowKey={(p) => p.id}
  defaultPage={1}
  defaultPageSize={2}
  defaultSearch=""
  defaultSelected={[]}
  defaultFilters={[]}
  defaultSort={[]}
  defaultHiddenColumns={[]}
/>;
<DataTable
  rows={people}
  caption="People"
  columns={[{ key: 'name', header: 'Name', cell: (p) => p.name }]}
  rowKey="name"
/>;
<DataTable
  rows={people}
  caption="People"
  columns={[{ key: 'name', header: 'Name', cell: (p) => p.name }]}
  // @ts-expect-error A key comes from the columns, even when they are inline.
  rowKey="id"
/>;
// @ts-expect-error The id is not a column.
<DataTable {...props} rowKey="id" />;
// @ts-expect-error Only string or number fields can identify a row.
<DataTable {...props} rowKey="active" />;
// @ts-expect-error Unknown column.
<DataTable {...props} sort={[{ key: 'id', direction: 'ascending' }]} />;
// @ts-expect-error Unknown direction.
<DataTable {...props} defaultSort={[{ key: 'age', direction: 'up' }]} />;
// @ts-expect-error Unknown column.
<DataTable {...props} hiddenColumns={['id']} />;
// @ts-expect-error Unknown column.
<DataTable {...props} defaultHiddenColumns={['id']} />;
// @ts-expect-error Unknown column.
<DataTable {...props} filters={[{ key: 'id', value: 'A' }]} />;
// @ts-expect-error This column has no filter.
<DataTable {...props} filters={[{ key: 'active', value: 'A' }]} />;
// @ts-expect-error A number range has numeric ends.
<DataTable {...props} filters={[{ key: 'age', value: { from: 'A' } }]} />;
// @ts-expect-error A date range has dates.
<DataTable {...props} defaultFilters={[{ key: 'born', value: { to: 7 } }]} />;
// @ts-expect-error Use the padded ISO form for a date bound.
<DataTable {...props} filters={[{ key: 'born', value: { from: '2026-1-5' } }]} />;
// @ts-expect-error A city is a string.
<DataTable {...props} filters={[{ key: 'city', value: [4] }]} />;
// @ts-expect-error A choice needs a list.
<DataTable {...props} filters={[{ key: 'city', value: 'London' }]} />;
// @ts-expect-error A text filter needs a string.
<DataTable {...props} filters={[{ key: 'name', value: ['London'] }]} />;
// @ts-expect-error A table needs a name.
<DataTable {...props} caption={null} />;
// @ts-expect-error A custom header needs a name.
const noName: DataColumn<Person> = { key: 'name', header: <span />, cell: (p) => p.name };
// @ts-expect-error A number filter reads a number.
const text: DataColumn<Person> = { ...columns[0], filter: 'number' };
// @ts-expect-error Only a choice has options.
const options: DataColumn<Person> = { ...columns[0], options: [] };
export { noName, text, options };
// @ts-expect-error A controlled search has no default.
<DataTable {...props} search="" defaultSearch="" />;
// @ts-expect-error A controlled sort has no default.
<DataTable {...props} sort={[]} defaultSort={[]} />;
// @ts-expect-error Controlled selection has no default.
<DataTable {...props} selected={[]} defaultSelected={[]} />;
// @ts-expect-error Controlled filters have no default.
<DataTable {...props} filters={[]} defaultFilters={[]} />;
// @ts-expect-error Controlled columns have no default.
<DataTable {...props} hiddenColumns={[]} defaultHiddenColumns={[]} />;
// @ts-expect-error A controlled page has no default.
<DataTable {...props} page={1} defaultPage={1} />;
// @ts-expect-error A controlled pageSize has no default.
<DataTable {...props} pageSize={1} defaultPageSize={1} />;
