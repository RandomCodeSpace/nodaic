import { Button, ButtonGroup, ChevronDownIcon, IconButton, Menu, MenuItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Publish(): ReactElement {
  return (
    <ButtonGroup label="Publish">
      <Button variant="primary">Publish</Button>
      <Menu
        trigger={
          <IconButton variant="primary" label="More ways to publish">
            <ChevronDownIcon />
          </IconButton>
        }
      >
        <MenuItem>Publish later</MenuItem>
        <MenuItem>Publish only for the team</MenuItem>
      </Menu>
    </ButtonGroup>
  );
}
