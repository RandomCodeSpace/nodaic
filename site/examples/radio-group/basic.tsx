import { RadioGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function MergeMethod(): ReactElement {
  return (
    <RadioGroup
      label="Merge method"
      defaultValue="squash"
      options={[
        { value: 'squash', label: 'Squash and merge' },
        { value: 'rebase', label: 'Rebase and merge' },
        { value: 'merge', label: 'Merge commit', disabled: true },
      ]}
    />
  );
}
