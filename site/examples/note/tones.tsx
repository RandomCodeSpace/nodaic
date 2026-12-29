import { Note, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Tones(): ReactElement {
  return (
    <Stack align="stretch">
      <Note tone="info" title="Information">
        The next backup starts at 02:00.
      </Note>
      <Note tone="success" title="Done">
        The invoice was sent.
      </Note>
      <Note tone="warning" title="Warning">
        The certificate ends in 9 days.
      </Note>
      <Note tone="attention" title="Your answer is necessary">
        Two people wait for a decision.
      </Note>
      <Note tone="danger" title="Error">
        The payment did not go through.
      </Note>
    </Stack>
  );
}
