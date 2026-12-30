import { Dot, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Run(): ReactElement {
  return (
    <Stack direction="row" gap="s" align="center">
      <Dot tone="info" busy />
      <Text>The tests run now</Text>
    </Stack>
  );
}
