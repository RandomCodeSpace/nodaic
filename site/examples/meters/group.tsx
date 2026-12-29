import { GroupMeter, Stack, Text, type MeterState } from '@nodaic/ui';
import type { ReactElement } from 'react';

const states: MeterState<'passed' | 'waiting' | 'failed'>[] = [
  { value: 'passed', label: 'passed', tone: 'success' },
  { value: 'waiting', label: 'waiting', tone: 'attention' },
  { value: 'failed', label: 'failed', tone: 'danger' },
];

const few = ['passed', 'failed', 'passed', 'waiting', 'passed', 'passed'] as const;
const many = Array.from({ length: 140 }, (_, index) => (index % 9 === 0 ? 'failed' : 'passed'));

export default function Checks(): ReactElement {
  return (
    <Stack gap="l" align="stretch">
      <Stack gap="s" align="stretch">
        <Text>6 checks: 4 passed, 1 waiting, 1 failed</Text>
        <GroupMeter decorative states={states} items={few} />
      </Stack>
      <Stack gap="s" align="stretch">
        <Text>140 checks: 124 passed, 16 failed</Text>
        <GroupMeter decorative states={states} items={many} />
      </Stack>
    </Stack>
  );
}
