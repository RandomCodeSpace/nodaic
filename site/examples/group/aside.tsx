import { Group, Tag, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Checks(): ReactElement {
  return (
    <Group title="Checks" aside={<Tag tone="danger">1 failed</Tag>}>
      <Text>Accessibility: passed</Text>
      <Text>Unit tests: failed</Text>
    </Group>
  );
}
