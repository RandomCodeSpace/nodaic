import { Segmented } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function View(): ReactElement {
  return (
    <Segmented
      aria-label="View"
      defaultValue="list"
      options={[
        { value: 'list', label: 'List' },
        { value: 'board', label: 'Board' },
        { value: 'graph', label: 'Graph' },
      ]}
    />
  );
}
