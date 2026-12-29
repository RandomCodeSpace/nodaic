import { Actions, Button } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Variants(): ReactElement {
  return (
    <Actions>
      <Button variant="primary">Publish</Button>
      <Button>Run again</Button>
      <Button variant="quiet">Details</Button>
      <Button variant="danger">Stop</Button>
      <Button disabled>Not possible</Button>
    </Actions>
  );
}
