import { Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Amounts(): ReactElement {
  return (
    <>
      <Text numeric>1,111.00 EUR</Text>
      <Text numeric>8,848.50 EUR</Text>
    </>
  );
}
