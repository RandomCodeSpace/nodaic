import { Button, Popover, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Side(): ReactElement {
  return (
    <Stack align="start">
      <Popover
        trigger={<Button>Limits</Button>}
        title="Limits of a run"
        description="They are the same for each project."
        side="right"
      >
        <Text>A run can use 4 processors and 16 GB of memory. It stops after 60 minutes.</Text>
      </Popover>
    </Stack>
  );
}
