import { Highlight, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Result(): ReactElement {
  return (
    <Text>
      <Highlight query="session timeout">The session timeout is now 30 minutes.</Highlight>
    </Text>
  );
}
