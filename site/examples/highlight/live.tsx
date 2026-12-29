import { Highlight, List, ListItem, SearchInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const commits = ['Correct the login redirect', 'Add the login page', 'Update the invoice template'];

export default function Commits(): ReactElement {
  const [query, setQuery] = useState('login');
  return (
    <>
      <SearchInput label="Search commits" value={query} onChange={(event) => setQuery(event.target.value)} />
      <List aria-label="Commits">
        {commits.map((title) => (
          <ListItem key={title} title={<Highlight query={query}>{title}</Highlight>} />
        ))}
      </List>
    </>
  );
}
