import { RadioGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Tool(): ReactElement {
  return (
    <RadioGroup
      columns
      label="Which tool installs the packages?"
      defaultValue="pnpm"
      options={[
        { value: 'pnpm', label: 'pnpm', detail: 'Recommended' },
        { value: 'npm', label: 'npm' },
        { value: 'yarn', label: 'yarn' },
      ]}
    />
  );
}
