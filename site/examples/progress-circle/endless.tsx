import { ProgressCircle, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Connecting(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <ProgressCircle label="Connecting to the database" size="s" />
      <Text as="span">Connecting to the database</Text>
    </Stack>
  );
}
