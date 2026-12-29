import { ShareMeter, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

const disk = [
  { label: 'photos', value: 42, valueText: '42 GB' },
  { label: 'video', value: 18, valueText: '18 GB' },
  { label: 'other', value: 6, valueText: '6 GB' },
] as const;

export default function Disk(): ReactElement {
  return (
    <Stack gap="s" align="stretch">
      <Text>Photos 42 GB, video 18 GB, other 6 GB</Text>
      <ShareMeter label="Disk" parts={disk} />
      <ShareMeter label="Disk in one color" parts={disk} tone="info" />
    </Stack>
  );
}
