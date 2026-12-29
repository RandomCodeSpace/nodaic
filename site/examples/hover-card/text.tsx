import { HoverCard, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Sentence(): ReactElement {
  return (
    <Text>
      The fault started in{' '}
      <HoverCard href="#properties" preview={<Text>Change the session store. Merged on 28 December.</Text>}>
        pull request 42
      </HoverCard>
      .
    </Text>
  );
}
