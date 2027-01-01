import { AlertIcon, Button, CircleAlertIcon, Note, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Lines(): ReactElement {
  return (
    <Stack align="stretch" gap="xs">
      <Note
        tone="warning"
        title="The disk is nearly full."
        icon={<AlertIcon />}
        action={<Button size="small">Remove old files</Button>}
      >
        1.9 GB are free.
      </Note>
      <Note
        tone="danger"
        title="This page cannot be drawn."
        icon={<CircleAlertIcon />}
        action={<Button size="small">Copy the report</Button>}
      >
        Here is its text.
      </Note>
    </Stack>
  );
}
