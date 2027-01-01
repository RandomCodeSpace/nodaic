import { Composer } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function FourLines(): ReactElement {
  return <Composer rows={4} label="Task" placeholder="Say what to do" onSend={() => undefined} />;
}
