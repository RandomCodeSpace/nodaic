import { Composer } from '@nodaic/chat';
import { Button, Menu, MenuItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Disabled(): ReactElement {
  return (
    <Composer
      label="Message"
      placeholder="This conversation is in the archive"
      disabled
      reason="This conversation is in the archive."
      onSend={() => undefined}
      start={
        <Menu trigger={<Button variant="quiet">Archive</Button>}>
          <MenuItem>Take it out of the archive</MenuItem>
          <MenuItem>Make a copy</MenuItem>
        </Menu>
      }
    />
  );
}
