import { DescriptionList, MeterColor, ShareMeter, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const parts = [
  { label: 'Model', value: 252, detail: '47 calls', time: '4m 12s' },
  { label: 'Tools', value: 411, detail: '112 runs', time: '6m 51s' },
  { label: 'Waited for you', value: 178, detail: '3 requests', time: '2m 58s' },
] as const;
const places = [1, 2, 3] as const;

export default function Time(): ReactElement {
  return (
    <Stack gap="s">
      <ShareMeter decorative tone="neutral" parts={parts} />
      <DescriptionList
        orientation="between"
        items={parts.map(({ label, detail, time }, at) => ({
          key: label,
          label: (
            <>
              <MeterColor part={places[at] ?? 1} tone="neutral" />
              {label}
            </>
          ),
          detail,
          value: time,
        }))}
      />
    </Stack>
  );
}
