import { Progress, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Release(): ReactElement {
  return (
    <Stack gap="s" align="stretch">
      <Text>18 of 24 steps</Text>
      <Progress label="Release 2.4.0" value={18} max={24} valueText="18 of 24 steps" />
    </Stack>
  );
}
