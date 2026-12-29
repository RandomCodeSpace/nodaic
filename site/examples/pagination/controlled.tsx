import { List, ListItem, Pagination, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const people = ['Amara Diallo', 'Jon Bell', 'Priya Nair', 'Mateo Cruz', 'Lin Wei', 'Sara Holm'];

export default function Members(): ReactElement {
  const [page, setPage] = useState(1);
  return (
    <Stack align="stretch">
      <List aria-label="Members">
        {people.slice((page - 1) * 2, page * 2).map((name) => (
          <ListItem key={name} title={name} />
        ))}
      </List>
      <Pagination label="Pages of members" count={3} value={page} onValueChange={setPage} />
    </Stack>
  );
}
