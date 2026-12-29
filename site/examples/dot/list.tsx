import { Dot, List, ListItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Services(): ReactElement {
  return (
    <List aria-label="Services">
      <ListItem title="api-gateway" mark={<Dot tone="success" />}>
        Running
      </ListItem>
      <ListItem title="mail-worker" mark={<Dot tone="danger" />}>
        Stopped after an error
      </ListItem>
    </List>
  );
}
