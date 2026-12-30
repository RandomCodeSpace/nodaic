import { CopyButton, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

/** An application asks its server here. */
function loadReport(): Promise<string> {
  return new Promise((resolve) => {
    setTimeout(resolve, 1500, 'Run 1482: 214 tests passed.');
  });
}

export default function Report(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <Text>Report of run 1482</Text>
      <CopyButton label="Copy the report" text={loadReport} />
    </Stack>
  );
}
