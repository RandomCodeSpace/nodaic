import { Actions, AlertIcon, Button, Card, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Permission(): ReactElement {
  return (
    <Card group title="Delete 214 old copies?" tone="attention" mark={<AlertIcon />}>
      <Text>They are older than one year.</Text>
      <Actions>
        <Button variant="primary" tone="danger">
          Delete
        </Button>
        <Button>Keep them</Button>
      </Actions>
    </Card>
  );
}
