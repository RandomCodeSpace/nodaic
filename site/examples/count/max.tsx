import { Count, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Large(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <Text as="span">Open tickets</Text>
      <Count count={240} max={99} tone="neutral" label="240 open tickets" />
    </Stack>
  );
}
