import { List, ListItem, SearchInput, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const projects = ['billing-service', 'design-tokens', 'mobile-app', 'status-page'];

export default function ProjectSearch(): ReactElement {
  const [query, setQuery] = useState('');
  return (
    <Stack>
      <SearchInput
        label="Search projects"
        placeholder="Search projects"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <List aria-label="Projects">
        {projects
          .filter((name) => name.includes(query.toLowerCase()))
          .map((name) => (
            <ListItem key={name} title={name} />
          ))}
      </List>
    </Stack>
  );
}
