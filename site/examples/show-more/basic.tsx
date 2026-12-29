import { ShowMore, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Letter(): ReactElement {
  return (
    <ShowMore label="Show the whole letter" lessLabel="Show less" height={80}>
      <Text>
        Thank you for your order. We send it on Monday. The parcel has two parts, because the lamp comes from
        a different building. You get a message when each part leaves.
      </Text>
      <Text>
        If something is broken, send us a picture in 14 days. We then send a new one, and you do not pay for
        it. Keep the box until the lamp works.
      </Text>
      <Text>The bill is in the first part.</Text>
    </ShowMore>
  );
}
