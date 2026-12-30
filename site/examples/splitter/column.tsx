import { CodeBlock, Splitter, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Editor(): ReactElement {
  return (
    <Splitter
      direction="column"
      panes={[
        {
          label: 'Script',
          content: (
            <Stack padding="s">
              <CodeBlock title="build.sh" code={'pnpm install\npnpm build'} />
            </Stack>
          ),
        },
        {
          label: 'Output',
          content: (
            <Stack padding="s">
              <Text>Build finished in 41 s.</Text>
            </Stack>
          ),
        },
      ]}
    />
  );
}
