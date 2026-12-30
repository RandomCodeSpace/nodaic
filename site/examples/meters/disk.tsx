import { MeterKey, ShareMeter, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

const parts = [
  { label: 'Copies', value: 310, valueText: '310 GB', tone: 'warning' },
  { label: 'Other files', value: 120, valueText: '120 GB', tone: 'neutral' },
  { label: 'Free', value: 82, valueText: '82 GB', free: true },
] as const;

export default function Disk(): ReactElement {
  return (
    <Stack gap="s">
      <ShareMeter label="Disk" parts={parts} limit={400} limitText="Limit" />
      <MeterKey parts={parts} />
      <Text tone="neutral">The line is at 400 GB, where the oldest copies go away.</Text>
    </Stack>
  );
}
