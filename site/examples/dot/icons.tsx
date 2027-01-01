import { FileIcon, List, ListItem, SearchIcon, StateIcon, TerminalIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Agents(): ReactElement {
  return (
    <List aria-label="Agents">
      <ListItem title="Find the slow query" mark={<StateIcon icon={<SearchIcon />} tone="work" />}>
        Works for 2 minutes
      </ListItem>
      <ListItem title="Run the tests" mark={<StateIcon icon={<TerminalIcon />} tone="danger" />}>
        Failed: 3 tests
      </ListItem>
      <ListItem title="Write the notes" mark={<StateIcon icon={<FileIcon />} tone="success" />}>
        Done
      </ListItem>
    </List>
  );
}
