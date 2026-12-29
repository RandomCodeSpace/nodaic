import { Sources } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Plain(): ReactElement {
  return (
    <Sources
      title="Files that the answer used"
      sources={[{ title: 'budget-2027.xlsx', detail: 'sheet 2' }, { title: 'notes.txt' }]}
    />
  );
}
