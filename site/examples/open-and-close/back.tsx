import { BackProvider, Button, Drawer, Menu, MenuItem, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Phone(): ReactElement {
  return (
    // `always` is here so that you can try it with a mouse.
    <BackProvider always>
      <Stack direction="row" gap="s">
        <Menu trigger={<Button>Actions</Button>}>
          <MenuItem>Run again</MenuItem>
          <MenuItem>Open the log</MenuItem>
        </Menu>
        <Drawer trigger={<Button>Details</Button>} title="Run 1482">
          <Text>Go back in your browser to close it.</Text>
        </Drawer>
      </Stack>
    </BackProvider>
  );
}
