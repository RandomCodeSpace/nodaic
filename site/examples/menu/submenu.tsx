import { Button, Menu, MenuGroup, MenuItem, MenuSubmenu, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function FileMenu(): ReactElement {
  return (
    <Stack align="start">
      <Menu trigger={<Button>File</Button>}>
        <MenuGroup label="Report">
          <MenuItem>Rename</MenuItem>
          <MenuSubmenu label="Export">
            <MenuItem>PDF</MenuItem>
            <MenuItem>CSV</MenuItem>
          </MenuSubmenu>
        </MenuGroup>
      </Menu>
    </Stack>
  );
}
