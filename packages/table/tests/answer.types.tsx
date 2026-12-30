import { lazy } from 'react';
import { AnswerTable, type AnswerColumn } from '../src/answer/index.ts';
import { StateCell } from '../src/cells.ts';
import { DataTable } from '../src/index.ts';
import { columns, people } from './examples.tsx';
import { runColumns, runs, type Run } from './answer-examples.tsx';

const press = (): void => undefined;

// Rows of texts
<AnswerTable
  caption="Files"
  columns={['A', { header: 'B', align: 'end', show: 'bar' }]}
  rows={[['a', '1']]}
/>;
<AnswerTable
  caption="Files"
  columns={[{ text: 'A', node: <b>A</b> }]}
  rows={[[{ text: 'a', node: <b>a</b> }]]}
/>;
<AnswerTable
  caption="Files"
  columns={['A']}
  rows={[['a']]}
  current={0}
  onCurrentChange={(row) => row?.toFixed()}
/>;
// @ts-expect-error A table needs a name.
<AnswerTable columns={['A']} rows={[['a']]} />;
// @ts-expect-error An element needs a text for the sort and the filter.
<AnswerTable caption="Files" columns={['A']} rows={[[<b key="a">a</b>]]} />;
// @ts-expect-error A cell is a text and not a number.
<AnswerTable caption="Files" columns={['A']} rows={[[12]]} />;
// @ts-expect-error The key of a row of texts is its place.
<AnswerTable caption="Files" columns={['A']} rows={[['a']]} current="a" />;
// @ts-expect-error Without the current row, the table cannot show it.
<AnswerTable caption="Files" columns={['A']} rows={[['a']]} onCurrentChange={press} />;
// @ts-expect-error A bar is for numbers.
<AnswerTable caption="Files" columns={[{ header: 'A', show: 'bar', kind: 'text' }]} rows={[['a']]} />;
// @ts-expect-error This side does not exist.
<AnswerTable caption="Files" columns={[{ header: 'A', align: 'right' }]} rows={[['a']]} />;
// @ts-expect-error The design comes from the look.
<AnswerTable caption="Files" columns={['A']} rows={[['a']]} style={{ color: 'red' }} />;

// The code that loads later has the same types.
const Late = lazy(async () => ({ default: AnswerTable }));
<Late caption="Files" columns={['A', { header: 'B', align: 'end' }]} rows={[['a', '1']]} current={0} />;
// @ts-expect-error A cell is a text here too.
<Late caption="Files" columns={['A']} rows={[[12]]} />;

// Rows with fields
<AnswerTable
  caption="Runs"
  columns={runColumns}
  rows={runs}
  rowKey="id"
  current="a"
  onCurrentChange={press}
/>;
<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey={(run) => run.id} />;
// @ts-expect-error Rows with fields need a key.
<AnswerTable caption="Runs" columns={runColumns} rows={runs} />;
// @ts-expect-error A number that can be equal is no key.
<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey="seconds" />;
// @ts-expect-error The key is a text.
<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey="id" current={1} />;

const base = { key: 'a', header: 'A' } as const;
export const correct: readonly AnswerColumn<Run>[] = [
  { ...base, value: (run) => run.name, cell: (run) => <b>{run.name}</b> },
  { ...base, show: 'bar', value: (run) => run.seconds },
];
// @ts-expect-error Without a value, the table cannot sort.
export const noValue: AnswerColumn<Run> = { ...base, cell: (run) => run.name };
// @ts-expect-error A state is one of four.
export const noState: AnswerColumn<Run> = { ...base, show: 'state', value: () => 'done' };
// @ts-expect-error A state draws itself.
export const twoCells: AnswerColumn<Run> = {
  ...base,
  show: 'state',
  value: (run) => run.state,
  cell: () => 'x',
};
// @ts-expect-error The kind must be a number.
export const wrongKind: AnswerColumn<Run> = { ...base, show: 'bar', kind: 'date', value: () => 1 };

<StateCell state="passed">Passed</StateCell>;
// @ts-expect-error The color and the icon never say a state alone.
<StateCell state="passed" />;

// The same parts in a `DataTable`
<DataTable
  caption="People"
  columns={columns}
  rows={people}
  rowKey={(p) => p.id}
  current="a"
  onCurrentChange={press}
/>;
<DataTable
  caption="People"
  rows={people}
  rowKey={(p) => p.id}
  columns={[
    { key: 'name', header: 'Name', cell: (p) => p.name },
    { key: 'age', header: 'Age', cell: (p) => p.age, show: 'bar', value: (p) => p.age },
    // @ts-expect-error A bar needs a number.
    { key: 'city', header: 'City', cell: (p) => p.city, show: 'bar', value: (p) => p.city },
  ]}
/>;
