import { DescriptionList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Project(): ReactElement {
  return (
    <DescriptionList
      orientation="vertical"
      items={[
        {
          key: 'goal',
          label: 'Goal',
          value: 'Send each invoice to the customer on the first day of the month.',
        },
        { key: 'risk', label: 'Risk', value: 'The bank changes its file format in April.' },
      ]}
    />
  );
}
