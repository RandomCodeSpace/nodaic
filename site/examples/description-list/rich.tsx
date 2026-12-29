import { DescriptionList, Link, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Release(): ReactElement {
  return (
    <DescriptionList
      items={[
        { key: 'state', label: 'State', value: <Tag tone="success">Published</Tag> },
        { key: 'notes', label: 'Notes', value: <Link href="#properties">Changes in 2.4.0</Link> },
        { key: 'assets', label: 'Files', value: 'None' },
      ]}
    />
  );
}
