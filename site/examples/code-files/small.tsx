import { CodeFiles, Stack, Text, type CodeFile } from '@nodaic/ui';
import type { ReactElement } from 'react';

const files: CodeFile[] = [
  {
    path: 'config.yml',
    hunks: [
      {
        oldStart: 12,
        newStart: 12,
        lines: [
          { kind: 'context', text: 'server:' },
          { kind: 'removed', text: '  timeout: 30' },
          { kind: 'added', text: '  timeout: 120' },
        ],
      },
    ],
  },
];

export default function Small(): ReactElement {
  return (
    <Stack>
      <Text>The time limit is now two minutes:</Text>
      <CodeFiles label="The change" size="small" files={files} />
    </Stack>
  );
}
