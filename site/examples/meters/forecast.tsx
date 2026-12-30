import { ForecastMeter, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Budget(): ReactElement {
  return (
    <Stack gap="l" align="stretch">
      <Stack gap="s" align="stretch">
        <Text>Minutes: 410 of 1000 used, 870 expected at the end of the month</Text>
        <ForecastMeter
          label="Minutes"
          used={410}
          forecast={870}
          expected={500}
          expectedText="Today"
          max={1000}
        />
      </Stack>
      <Stack gap="s" align="stretch">
        <Text>Storage: 72 of 100 GB used, 130 GB expected at the end of the month</Text>
        <ForecastMeter
          label="Storage"
          used={72}
          forecast={130}
          expected={55}
          expectedText="Today"
          tone="warning"
        />
      </Stack>
    </Stack>
  );
}
