import { Button, CopyIcon, IconButton, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Copy(): ReactElement {
  return (
    <Stack direction="row">
      <Button>
        <CopyIcon />
        Copy the link
      </Button>
      <IconButton label="Copy the link">
        <CopyIcon />
      </IconButton>
    </Stack>
  );
}
