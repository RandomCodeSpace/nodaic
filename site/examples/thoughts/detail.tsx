import { Thoughts } from '@nodaic/chat';
import { Code } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Command(): ReactElement {
  return (
    <Thoughts
      label="Test run"
      steps={[
        {
          id: 'test',
          title: 'Ran the tests',
          state: 'done',
          time: '41 s',
          open: true,
          detail: (
            <p>
              <Code>pnpm test</Code> found 118 tests. All passed.
            </p>
          ),
        },
      ]}
    />
  );
}
