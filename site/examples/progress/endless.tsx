import { Progress, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Waiting(): ReactElement {
  return (
    <Stack gap="s" align="stretch">
      <Text>Waiting for a build machine</Text>
      <Progress label="Waiting for a build machine" />
    </Stack>
  );
}
