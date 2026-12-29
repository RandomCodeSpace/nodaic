import { Rating, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Average(): ReactElement {
  return (
    <>
      <Rating readOnly value={4.3} aria-label="Average of the template" />
      <Text tone="neutral">4.3 of 5 from 128 reviews</Text>
    </>
  );
}
