import { Heading } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Small(): ReactElement {
  return (
    <Heading level={3} size="s">
      Open invoices
    </Heading>
  );
}
