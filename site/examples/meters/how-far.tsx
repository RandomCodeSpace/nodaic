import { SegmentMeter, Stack, Text, type MeterState } from '@nodaic/ui';
import type { ReactElement } from 'react';

const states: MeterState<'done' | 'running' | 'stopped' | 'open'>[] = [
  { value: 'done', label: 'done', tone: 'success' },
  { value: 'running', label: 'running', tone: 'work' },
  { value: 'stopped', label: 'stopped', tone: 'neutral' },
  { value: 'open', label: 'open', free: true },
];

const tasks = [
  { name: 'Import', steps: ['done', 'done', 'done', 'running', 'running', 'stopped', 'open', 'open'] },
  { name: 'Search', steps: ['done', 'running', 'open'] },
  { name: 'Export', steps: ['done', 'done', 'done', 'done'] },
] as const;

export default function HowFar(): ReactElement {
  return (
    <Stack gap="s">
      {tasks.map(({ name, steps }) => (
        <Text key={name}>
          {name} <SegmentMeter sorted size="s" label={name} states={states} items={steps} />{' '}
          {steps.filter((step) => step === 'done').length} of {steps.length}
        </Text>
      ))}
    </Stack>
  );
}
