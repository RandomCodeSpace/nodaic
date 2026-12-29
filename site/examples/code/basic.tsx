import { Code, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Install(): ReactElement {
  return (
    <Text>
      Run <Code>pnpm install</Code> in the folder of the project.
    </Text>
  );
}
