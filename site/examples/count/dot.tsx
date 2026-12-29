import { Button, Count } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Updates(): ReactElement {
  return (
    <Count dot tone="info" label="There is a new version">
      <Button variant="quiet">Updates</Button>
    </Count>
  );
}
