import { List, ListItem, Splitter, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Files(): ReactElement {
  return (
    <Splitter
      defaultValue={[40, 60]}
      panes={[
        {
          label: 'Files',
          min: 20,
          content: (
            <List aria-label="Changed files">
              <ListItem title="login.ts" />
              <ListItem title="session.ts" />
            </List>
          ),
        },
        { label: 'Change', min: 30, content: <Text>The session now ends after 30 minutes.</Text> },
      ]}
    />
  );
}
