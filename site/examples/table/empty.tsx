import { Table } from '@nodaic/ui';
import type { ReactElement } from 'react';

const people: { name: string }[] = [];

export default function NoResult(): ReactElement {
  return (
    <Table
      caption="People"
      columns={[{ key: 'name', header: 'Name', cell: (person) => person.name }]}
      rows={people}
      rowKey={(person) => person.name}
      empty="No person matches the search."
    />
  );
}
