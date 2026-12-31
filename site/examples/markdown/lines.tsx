import { markdown } from '@nodaic/chat/markdown';
import { Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

const lines = [
  'Stopped: you denied `rm -rf build`',
  'Branched from [Write the docs](#docs)',
  'Do we keep the **old** cache?',
];

export default function Lines(): ReactElement {
  return (
    <Stack gap="s">
      {lines.map((line) => (
        <Text key={line}>{markdown.line(line)}</Text>
      ))}
    </Stack>
  );
}
