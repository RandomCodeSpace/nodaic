import { Breadcrumbs } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Path(): ReactElement {
  return (
    <Breadcrumbs
      items={[
        { href: '#properties', label: 'Projects' },
        { href: '#properties', label: 'Billing service' },
        { href: '#properties', label: 'Run 1482' },
      ]}
    />
  );
}
