import { SegmentMeter, Stack, Text, type MeterState } from '@nodaic/ui';
import type { ReactElement } from 'react';

const states: MeterState<'done' | 'running' | 'open' | 'failed'>[] = [
  { value: 'done', label: 'done', tone: 'success' },
  { value: 'running', label: 'running', tone: 'info' },
  { value: 'open', label: 'open', tone: 'neutral' },
  { value: 'failed', label: 'failed', tone: 'danger' },
];

export default function Steps(): ReactElement {
  return (
    <Stack gap="s">
      <Text>
        Build{' '}
        <SegmentMeter label="Build" states={states} items={['done', 'done', 'running', 'open', 'open']} />
      </Text>
      <Text>
        Test <SegmentMeter label="Test" states={states} items={['done', 'failed', 'done']} />
      </Text>
    </Stack>
  );
}
