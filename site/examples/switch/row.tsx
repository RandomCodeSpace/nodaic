import { List, ListItem, Switch } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Notices(): ReactElement {
  return (
    <List>
      <ListItem
        title={<span id="notice-fail">Send a message when a run fails</span>}
        actions={<Switch aria-labelledby="notice-fail" defaultChecked />}
      />
      <ListItem
        title={<span id="notice-pass">Send a message when a run passes</span>}
        actions={<Switch aria-labelledby="notice-pass" />}
      />
    </List>
  );
}
