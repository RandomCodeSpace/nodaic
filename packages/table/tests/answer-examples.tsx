import { FileLink, Prose, ProseTable } from '@nodaic/ui';
import type { ReactElement, ReactNode } from 'react';
import { AnswerTable, type AnswerColumn, type AnswerText } from '../src/answer/index.ts';

export const heads = ['File', 'Size', 'Time', 'Result', 'Note'];

export const files: readonly (readonly string[])[] = [
  ['src/app.ts', '12 KB', '1.2 s', 'passed', 'The start of the program, with all of its parts.'],
  ['src/item-10.ts', '900 B', '900 ms', 'failed', 'Two tests do not pass on a slow computer.'],
  ['src/item-9.ts', '', '2m 5s', 'passed', ''],
  ['src/lib/total.ts', '1.5 MB', '14 s', 'skipped', 'Nobody uses this file now.'],
  ['src/lib/café.ts', '3 KB', '', 'warning', 'A name with a mark.'],
];

/** The same rows again, with other names. */
export function many(count: number): readonly (readonly string[])[] {
  return Array.from({ length: count }, (_, index) => {
    const [, size = '', time = '', result = '', note = ''] = files[index % files.length] ?? [];
    return [`file ${String(index + 1)}`, size, time, result, note];
  });
}

const nodeOf = (cell: AnswerText | undefined): ReactNode => (typeof cell === 'object' ? cell.node : cell);

/** The table that an `AnswerTable` replaces. */
export function Plain({
  columns = heads,
  rows,
  boxed = false,
}: {
  columns?: readonly AnswerText[];
  rows: readonly (readonly AnswerText[])[];
  boxed?: boolean;
}): ReactElement {
  return (
    <ProseTable boxed={boxed}>
      <thead>
        <tr>
          {columns.map((column, index) => (
            // oxlint-disable-next-line react/no-array-index-key -- a cell has only its place
            <th key={index}>{nodeOf(column)}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {rows.map((row, place) => (
          // oxlint-disable-next-line react/no-array-index-key -- the same
          <tr key={place}>
            {row.map((cell, index) => (
              // oxlint-disable-next-line react/no-array-index-key -- the same
              <td key={index}>{nodeOf(cell)}</td>
            ))}
          </tr>
        ))}
      </tbody>
    </ProseTable>
  );
}

export interface Run {
  id: string;
  name: string;
  seconds: number | null;
  change: number;
  state: 'passed' | 'failed' | 'warning' | 'skipped';
  path: string;
}

export const runs: readonly Run[] = [
  { id: 'a', name: 'Build', seconds: 120, change: -20, state: 'passed', path: 'packages/ui/src/index.ts' },
  {
    id: 'b',
    name: 'Test',
    seconds: 840,
    change: 35,
    state: 'failed',
    path: 'packages/table/src/answer/table.tsx',
  },
  { id: 'c', name: 'Lint', seconds: 9, change: 0, state: 'warning', path: 'scripts/closed-css.ts' },
  { id: 'd', name: 'Publish', seconds: null, change: -5, state: 'skipped', path: 'package.json' },
];

export const runColumns: readonly AnswerColumn<Run>[] = [
  { key: 'name', header: 'Name', value: (run) => run.name },
  {
    key: 'seconds',
    header: 'Time',
    align: 'end',
    show: 'bar',
    value: (run) => run.seconds,
    cell: (run) => (run.seconds === null ? '—' : `${String(run.seconds)} s`),
  },
  { key: 'change', header: 'Change', align: 'end', show: 'bar', value: (run) => run.change },
  { key: 'state', header: 'Result', show: 'state', value: (run) => run.state },
  { key: 'path', header: 'Path', show: 'path', value: (run) => run.path },
];

const linked: readonly (readonly AnswerText[])[] = [
  [{ text: 'src/app.ts', node: <FileLink path="src/app.ts" /> }, '12'],
  [{ text: 'total', node: <strong>total</strong> }, '40'],
];

/** The states of the table. Each one runs through axe and the content policy. */
export const answers: Record<string, ReactElement> = {
  texts: <AnswerTable caption="Files" columns={heads} rows={files} />,
  'many rows': <AnswerTable caption="Files" columns={heads} rows={many(26)} />,
  pages: <AnswerTable caption="Files" columns={heads} rows={many(120)} />,
  fields: (
    <AnswerTable
      caption="Runs"
      columns={runColumns}
      rows={runs}
      rowKey="id"
      current="b"
      onCurrentChange={() => undefined}
    />
  ),
  elements: <AnswerTable caption="Links" columns={['Path', 'Lines']} rows={linked} />,
  'no rows': <AnswerTable caption="Files" columns={heads} rows={[]} />,
};

export function inText(part: ReactNode): ReactElement {
  return (
    <Prose>
      <p>The table shows each file.</p>
      {part}
      <p>The text goes on here.</p>
    </Prose>
  );
}
