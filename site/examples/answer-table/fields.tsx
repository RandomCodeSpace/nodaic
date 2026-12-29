import { Prose, Segmented, Stack } from '@nodaic/ui';
import { AnswerTable, type AnswerColumn } from '@nodaic/table/answer';
import { useState, type ReactElement } from 'react';

interface Run {
  id: string;
  name: string;
  seconds: number;
  change: number;
  state: 'passed' | 'failed' | 'warning' | 'skipped';
  path: string;
}

const runs: readonly Run[] = [
  { id: 'build', name: 'Build', seconds: 120, change: -20, state: 'passed', path: 'scripts/build.ts' },
  { id: 'test', name: 'Test', seconds: 840, change: 35, state: 'failed', path: 'tests/unit/all.test.ts' },
  { id: 'lint', name: 'Lint', seconds: 90, change: 12, state: 'warning', path: 'scripts/lint.ts' },
];

const columns: readonly AnswerColumn<Run>[] = [
  { key: 'name', header: 'Name', value: (run) => run.name },
  {
    key: 'seconds',
    header: 'Time',
    align: 'end',
    show: 'bar',
    value: (run) => run.seconds,
    cell: (run) => `${String(run.seconds)} s`,
  },
  { key: 'change', header: 'Change', align: 'end', show: 'bar', value: (run) => run.change },
  { key: 'state', header: 'Result', show: 'state', value: (run) => run.state },
  { key: 'path', header: 'File', show: 'path', value: (run) => run.path },
];

export default function Runs(): ReactElement {
  const [current, setCurrent] = useState<string | null>('test');
  return (
    <Stack>
      <Segmented
        label="Run"
        options={runs.map((run) => ({ value: run.id, label: run.name }))}
        value={current ?? ''}
        onValueChange={setCurrent}
      />
      <Prose>
        <AnswerTable
          caption="Runs"
          columns={columns}
          rows={runs}
          rowKey="id"
          current={current}
          onCurrentChange={setCurrent}
        />
      </Prose>
    </Stack>
  );
}
