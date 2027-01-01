import { ShowMore } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Message(): ReactElement {
  return (
    <ShowMore label="Show more" lessLabel="Show less" lines={2} end={<time dateTime="10:05">10:05</time>}>
      <p>
        The lamp is here, thank you. One of the two screws is missing, and the cable is shorter than in the
        picture. Can you send me the screw, and can I get a longer cable for it?
      </p>
      <p>I am at home each day after five.</p>
    </ShowMore>
  );
}
