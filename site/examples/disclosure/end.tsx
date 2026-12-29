import { Disclosure, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Sizes(): ReactElement {
  return (
    <>
      <Disclosure summary="Copies" end="310 GB">
        <Text>214 copies of 12 services.</Text>
      </Disclosure>
      <Disclosure summary="Logs" end="4.2 GB">
        <Text>The logs of 30 days.</Text>
      </Disclosure>
    </>
  );
}
