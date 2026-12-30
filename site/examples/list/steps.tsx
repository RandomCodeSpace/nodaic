import { List, ListItem, Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Steps(): ReactElement {
  return (
    <Prose>
      <p>Do these three steps today:</p>
      <List compact lines marks="number">
        <ListItem title="Take the key out of the code" />
        <ListItem title="Make a new key">Only the server needs it.</ListItem>
        <ListItem title="Start the service again" />
      </List>
    </Prose>
  );
}
