import { Spinner, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Reading(): ReactElement {
  return (
    <Text>
      <Spinner kind="dots" tone="info" /> Reads the invoices
    </Text>
  );
}
