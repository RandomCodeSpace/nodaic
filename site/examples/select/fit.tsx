import { Card, List, ListItem, Select, Switch } from '@nodaic/ui';
import type { ReactElement } from 'react';

const languages = [
  { value: 'en', label: 'English' },
  { value: 'de', label: 'German' },
  { value: 'pt', label: 'Portuguese (Brazil)' },
] as const;

export default function Settings(): ReactElement {
  return (
    <Card>
      <List>
        <ListItem
          title="Language"
          actions={<Select aria-label="Language" fit options={languages} defaultValue="en" />}
        >
          For the names of the menus.
        </ListItem>
        <ListItem title="Send a report" actions={<Switch aria-label="Send a report" defaultChecked />} />
      </List>
    </Card>
  );
}
