import { Duration, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Build(): ReactElement {
  return (
    <Text>
      The build took <Duration value={72_000} />.
    </Text>
  );
}
