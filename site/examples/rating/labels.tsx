import { Rating } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function German(): ReactElement {
  return (
    <div lang="de">
      <Rating aria-label="Bewertung" defaultValue={3} starLabel={(value, max) => `${value} von ${max}`} />
    </div>
  );
}
