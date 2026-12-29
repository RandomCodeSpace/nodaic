import { List, ListItem, ScrollArea } from '@nodaic/ui';
import type { ReactElement } from 'react';

const people = ['Amara', 'Jon', 'Priya', 'Mateo', 'Lin', 'Sara', 'Tomas', 'Noor'];

export default function Activity(): ReactElement {
  return (
    <ScrollArea label="Recent activity">
      <List>
        {people.map((name, index) => (
          <ListItem key={name} title={`${name} published version 2.${String(index)}.0`} />
        ))}
      </List>
    </ScrollArea>
  );
}
