import { Button, Stack, Tooltip } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Locked(): ReactElement {
  return (
    <Stack align="start">
      <Tooltip text="Only an owner can publish">
        <Button disabled>Publish</Button>
      </Tooltip>
    </Stack>
  );
}
