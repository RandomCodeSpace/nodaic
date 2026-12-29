import { Button, CloseIcon, EditIcon, IconButton, Menu, MenuItem, MoreIcon, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Tones(): ReactElement {
  return (
    <Stack gap="m">
      <Stack direction="row" gap="xs">
        <IconButton label="Rename" tone="neutral">
          <EditIcon />
        </IconButton>
        <IconButton label="Remove" tone="neutral">
          <CloseIcon />
        </IconButton>
        <Menu
          trigger={
            <IconButton label="More" tone="neutral">
              <MoreIcon />
            </IconButton>
          }
        >
          <MenuItem>Copy the address</MenuItem>
        </Menu>
      </Stack>
      <Stack direction="row" gap="s" wrap>
        <Button variant="quiet" tone="danger">
          Try again
        </Button>
        <Button variant="quiet" tone="attention">
          Answer
        </Button>
        <Button variant="primary" tone="danger">
          Delete all files
        </Button>
      </Stack>
    </Stack>
  );
}
