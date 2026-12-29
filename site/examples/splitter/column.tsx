import { CodeBlock, Splitter, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Editor(): ReactElement {
  return (
    <Splitter
      direction="column"
      panes={[
        { label: 'Script', content: <CodeBlock title="build.sh" code={'pnpm install\npnpm build'} /> },
        { label: 'Output', content: <Text>Build finished in 41 s.</Text> },
      ]}
    />
  );
}
