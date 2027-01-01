import { InfoTip, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Load(): ReactElement {
  return (
    <Text>
      Load of the server <InfoTip label="the load of the server">The mean of the last five minutes.</InfoTip>
    </Text>
  );
}
