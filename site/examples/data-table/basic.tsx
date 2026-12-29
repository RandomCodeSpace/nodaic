import { DataTable } from '@nodaic/table';
import type { ReactElement } from 'react';
import { columns, runs } from './runs.tsx';

export default function Runs(): ReactElement {
  return (
    <DataTable
      caption="Runs"
      showCaption
      columns={columns}
      rows={runs}
      rowKey={(run) => run.id}
      pageSize={4}
    />
  );
}
