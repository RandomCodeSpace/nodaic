import { addDays } from '@nodaic/dates';
import { DescriptionList } from '@nodaic/ui';
import type { ReactElement } from 'react';

const sent = '2026-12-29';

export default function Terms(): ReactElement {
  return (
    <DescriptionList
      items={[
        { key: 'sent', label: 'Invoice sent', value: sent },
        { key: 'due', label: 'Payment due', value: addDays(sent, 30) },
      ]}
    />
  );
}
