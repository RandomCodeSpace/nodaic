import { Button, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Lines(): ReactElement {
  const [all, setAll] = useState(false);
  return (
    <Text>
      {all ? 'You see all lines.' : '12 lines are hidden.'}{' '}
      <Button variant="link" onClick={() => setAll(!all)}>
        {all ? 'Show fewer' : 'Show all'}
      </Button>
    </Text>
  );
}
