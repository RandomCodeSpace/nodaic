import { IconButton, Stack, Text, Tooltip } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Explain(): ReactElement {
  return (
    <Stack direction="row" gap="xs">
      <Text as="span">Keep the log</Text>
      <Tooltip openOnPress text="A log that is older is deleted each night.">
        <IconButton size="tiny" label="About the log">
          <b aria-hidden="true">?</b>
        </IconButton>
      </Tooltip>
    </Stack>
  );
}
