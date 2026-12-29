import { DescriptionList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Run(): ReactElement {
  return (
    <DescriptionList
      items={[
        { key: 'branch', label: 'Branch', value: 'main' },
        { key: 'by', label: 'Started by', value: 'Amara Diallo' },
        { key: 'time', label: 'Time', value: '4 min 6 s' },
      ]}
    />
  );
}
