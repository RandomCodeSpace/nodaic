import { Heading, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Title(): ReactElement {
  return (
    <>
      <Heading level={2} size="m">
        Delivery status
      </Heading>
      <Text>All deliveries of this week are on time.</Text>
    </>
  );
}
