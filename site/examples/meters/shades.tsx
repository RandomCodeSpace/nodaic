import { MeterKey, ShareMeter, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const parts = [
  { label: 'System', value: 6, valueText: '6 GB', shade: 5 },
  { label: 'Fonts', value: 3, valueText: '3 GB', shade: 4 },
  { label: 'Tools', value: 15, valueText: '15 GB', shade: 3 },
  { label: 'Files', value: 10, valueText: '10 GB', shade: 2 },
  { label: 'Pictures', value: 50, valueText: '50 GB', shade: 1 },
  { label: 'Free', value: 116, valueText: '116 GB', free: true },
] as const;

export default function Memory(): ReactElement {
  return (
    <Stack gap="s" align="stretch">
      <ShareMeter
        label="Memory"
        parts={parts}
        tone="neutral"
        limit={134}
        limitText="Cleans up"
        limitTone="attention"
      />
      <MeterKey parts={parts} tone="neutral" />
    </Stack>
  );
}
