import { Button, Count } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Inbox(): ReactElement {
  return (
    <Count count={3} label="3 new messages">
      <Button>Inbox</Button>
    </Count>
  );
}
