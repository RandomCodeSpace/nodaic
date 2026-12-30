import { Meter, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Storage(): ReactElement {
  return (
    <Stack gap="s" align="stretch">
      <Text>Storage: 46 of 50 GB</Text>
      <Meter
        label="Storage"
        value={46}
        max={50}
        tone="warning"
        valueText="46 of 50 GB, warning at 40 GB"
        mark={40}
        markText="Warning"
      />
    </Stack>
  );
}
