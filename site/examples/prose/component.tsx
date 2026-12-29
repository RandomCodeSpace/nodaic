import { Note, Prose } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Migration(): ReactElement {
  return (
    <Prose>
      <p>Move the data before you update.</p>
      <Note tone="warning" title="Make a copy first">
        The update changes the tables of the database.
      </Note>
    </Prose>
  );
}
