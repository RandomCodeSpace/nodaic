import { Tree } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Files(): ReactElement {
  return (
    <Tree
      label="Files"
      defaultExpanded={['src']}
      defaultValue={['src/app.ts']}
      options={[
        {
          value: 'src',
          label: 'src',
          children: [
            { value: 'src/app.ts', label: 'app.ts' },
            { value: 'src/login.ts', label: 'login.ts' },
          ],
        },
        { value: 'README.md', label: 'README.md' },
      ]}
    />
  );
}
