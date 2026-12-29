import { List, ListItem, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Findings(): ReactElement {
  return (
    <List compact marks="word">
      <ListItem mark={<Tag tone="danger">High</Tag>} title="The total has a wrong sign" />
      <ListItem mark={<Tag>Low</Tag>} title="A title is too long">
        On the first page of the report
      </ListItem>
    </List>
  );
}
