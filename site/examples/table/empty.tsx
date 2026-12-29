import { Table } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function NoResult(): ReactElement {
  return (
    <Table
      caption="People"
      columns={[{ key: 'name', header: 'Name', cell: (row: { name: string }) => row.name }]}
      rows={[]}
      rowKey={(row) => row.name}
      empty="No person matches the search."
    />
  );
}
