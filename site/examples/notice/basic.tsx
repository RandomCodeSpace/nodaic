import { Notice } from '@nodaic/chat';
import { Button, SystemIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Notices(): ReactElement {
  return (
    <>
      <Notice icon={<SystemIcon />} time="11:25" detail={<p>The assistant kept the last 40 messages.</p>}>
        The conversation was long, so the assistant made it shorter.
      </Notice>
      <Notice tone="attention" actions={<Button size="tiny">Try again</Button>}>
        The connection was away for 2 minutes.
      </Notice>
    </>
  );
}
