import { Dot, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Service(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <Dot tone="success" label="Running" />
      <Text as="span">billing-service</Text>
    </Stack>
  );
}
