import { HoverCard, Stack, Tag, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Run(): ReactElement {
  return (
    <HoverCard
      href="#properties"
      preview={
        <Stack gap="s" align="start">
          <Tag tone="success">Passed</Tag>
          <Text>24 steps in 4 min 6 s</Text>
        </Stack>
      }
    >
      Run 1482
    </HoverCard>
  );
}
