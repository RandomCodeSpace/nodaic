import { Note } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Warning(): ReactElement {
  return (
    <Note tone="warning" title="Almost out of minutes">
      124 of 200 minutes are used in December.
    </Note>
  );
}
