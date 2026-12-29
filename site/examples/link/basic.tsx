import { Link, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Sentence(): ReactElement {
  return (
    <Text>
      The run used the <Link href="#properties">configuration of the main branch</Link>.
    </Text>
  );
}
