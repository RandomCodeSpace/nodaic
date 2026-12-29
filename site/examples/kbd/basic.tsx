import { Kbd, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Keys(): ReactElement {
  return (
    <Text>
      Press <Kbd>Ctrl</Kbd> <Kbd>K</Kbd> to search the commands.
    </Text>
  );
}
