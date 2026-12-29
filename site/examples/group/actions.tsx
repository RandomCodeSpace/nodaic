import { Actions, Button } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Confirm(): ReactElement {
  return (
    <Actions>
      <Button variant="primary">Save</Button>
      <Button>Cancel</Button>
    </Actions>
  );
}
