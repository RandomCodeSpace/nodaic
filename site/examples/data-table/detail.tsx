import { DataTable } from '@nodaic/table';
import { DescriptionList } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { columns, runs, type Run } from './runs.tsx';

function details(run: Run): ReactElement {
  return (
    <DescriptionList
      items={[
        { key: 'by', label: 'Started by', value: run.by },
        { key: 'day', label: 'Day', value: run.day },
      ]}
    />
  );
}

export default function Details(): ReactElement {
  return (
    <DataTable
      caption="Runs with details"
      columns={columns}
      rows={runs}
      rowKey={(run) => run.id}
      pageSize={3}
      detail={details}
    />
  );
}
