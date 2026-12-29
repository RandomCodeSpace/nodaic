import { Group, Progress, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Release(): ReactElement {
  return (
    <Group title="Release 2.4.0" size="large">
      <Progress label="Release 2.4.0" value={18} max={24} valueText="18 of 24 steps" />
      <Text tone="neutral">18 of 24 steps are done.</Text>
    </Group>
  );
}
