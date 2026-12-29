import { Code, CopyButton, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const command = 'pnpm add @nodaic/ui';

export default function Install(): ReactElement {
  return (
    <Stack direction="row" wrap>
      <Code>{command}</Code>
      <CopyButton text={command} />
    </Stack>
  );
}
