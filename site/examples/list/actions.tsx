import { Button, List, ListItem, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Invitations(): ReactElement {
  const [people, setPeople] = useState(['priya@example.org', 'mateo@example.org']);
  if (!people.length) return <Text>No open invitations.</Text>;
  return (
    <List aria-label="Invitations">
      {people.map((email) => (
        <ListItem
          key={email}
          title={email}
          actions={
            <Button
              size="small"
              aria-label={`Cancel the invitation for ${email}`}
              onClick={() => setPeople(people.filter((other) => other !== email))}
            >
              Cancel
            </Button>
          }
        />
      ))}
    </List>
  );
}
