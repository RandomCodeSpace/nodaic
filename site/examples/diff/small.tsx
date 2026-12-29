import { Diff, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Small(): ReactElement {
  return (
    <Stack>
      <Text>The time limit is now two minutes:</Text>
      <Diff
        size="small"
        path="config.yml"
        hunks={[
          {
            oldStart: 12,
            newStart: 12,
            lines: [
              { kind: 'context', text: 'server:' },
              { kind: 'removed', text: '  timeout: 30' },
              { kind: 'added', text: '  timeout: 120' },
            ],
          },
        ]}
      />
    </Stack>
  );
}
