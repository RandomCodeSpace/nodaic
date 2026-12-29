import { DiffMeter, List, ListItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Changes(): ReactElement {
  return (
    <List>
      <ListItem title="page.tsx" actions={<DiffMeter label="page.tsx" added={40} removed={12} />}>
        40 lines added, 12 removed
      </ListItem>
      <ListItem title="words.tsx" actions={<DiffMeter label="words.tsx" added={210} removed={1} />}>
        210 lines added, 1 removed
      </ListItem>
    </List>
  );
}
