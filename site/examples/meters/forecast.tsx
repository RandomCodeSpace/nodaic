import { ForecastKey, ForecastMeter, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Budget(): ReactElement {
  return (
    <Stack gap="l" align="stretch">
      <Stack gap="s" align="stretch">
        <Text>Minutes: 410 of 1000 used, 870 expected at the end of the month</Text>
        <ForecastMeter label="Minutes" used={410} forecast={870} expected={500} max={1000} />
        <ForecastKey used="Used" forecast="At the end of the month" expected="500, the plan for today" />
      </Stack>
      <Stack gap="s" align="stretch">
        <Text>Storage: 72 of 100 GB used, 130 GB expected at the end of the month</Text>
        <ForecastMeter label="Storage" used={72} forecast={130} expected={55} tone="warning" />
        <ForecastKey
          tone="warning"
          used="Used"
          forecast="At the end of the month"
          expected="55 GB, the plan for today"
        />
      </Stack>
    </Stack>
  );
}
