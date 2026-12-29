import { DescriptionList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Facts(): ReactElement {
  return (
    <DescriptionList
      compact
      items={[
        { key: 'branch', label: 'Branch', value: 'main' },
        { key: 'person', label: 'Responsible', value: 'Ada Lovelace' },
      ]}
    />
  );
}
