import { DataTable, toCsv } from '@nodaic/table';
import { CodeBlock, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { columns, runs } from './runs.tsx';

export default function Export(): ReactElement {
  return (
    <Stack align="stretch">
      <DataTable
        caption="Runs to export"
        columns={columns}
        rows={runs}
        rowKey={(run) => run.id}
        exportName="runs.csv"
        pageSize={3}
      />
      <CodeBlock title="runs.csv" code={toCsv(columns, runs).replaceAll('\r\n', '\n')} />
    </Stack>
  );
}
