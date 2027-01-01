import { Button, CircleCrossIcon, Note } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Fault(): ReactElement {
  return (
    <Note
      form="area"
      tone="danger"
      icon={<CircleCrossIcon />}
      title="The host does not answer"
      action={<Button size="small">Sign in again</Button>}
    >
      It did not accept the sign-in. Runs still work, but no new change arrives.
    </Note>
  );
}
