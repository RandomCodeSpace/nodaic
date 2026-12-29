import { Button, CloseIcon, EditIcon, IconButton, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Row(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <Text as="span">report.pdf</Text>
      <Button size="tiny">Open</Button>
      <IconButton size="tiny" label="Rename">
        <EditIcon />
      </IconButton>
      <IconButton size="tiny" label="Remove">
        <CloseIcon />
      </IconButton>
    </Stack>
  );
}
