import { RadioGroup, Recommended } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Tool(): ReactElement {
  return (
    <RadioGroup
      columns
      letters={16}
      label="Which tool installs the packages?"
      defaultValue="npm"
      options={[
        {
          value: 'pnpm',
          label: (
            <>
              pnpm <Recommended />
            </>
          ),
        },
        { value: 'npm', label: 'npm' },
        { value: 'yarn', label: 'yarn' },
      ]}
    />
  );
}
