import { Separator, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Summary(): ReactElement {
  return (
    <Stack>
      <Text>Subtotal: 120.00 EUR</Text>
      <Separator />
      <Text strong>Total: 142.80 EUR</Text>
    </Stack>
  );
}
