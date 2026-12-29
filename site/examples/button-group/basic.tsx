import { Button, ButtonGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function RunButtons(): ReactElement {
  return (
    <ButtonGroup label="Run 1482">
      <Button>Run again</Button>
      <Button>Stop</Button>
      <Button>Show log</Button>
    </ButtonGroup>
  );
}
