import { Avatar, List, ListItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Members(): ReactElement {
  return (
    <List aria-label="Members">
      <ListItem title="Amara Diallo" mark={<Avatar name="Amara Diallo" />}>
        Owner
      </ListItem>
      <ListItem title="Jon Bell" mark={<Avatar name="Jon Bell" />}>
        Reviewer
      </ListItem>
    </List>
  );
}
