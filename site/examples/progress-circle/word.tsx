import { ProgressCircle, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Memory(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <ProgressCircle label="Used memory" size="xs" value={62} />
      <Text as="span">62% of the memory</Text>
    </Stack>
  );
}
