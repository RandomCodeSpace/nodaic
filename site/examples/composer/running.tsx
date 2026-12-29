import { Composer } from '@nodaic/chat';
import { useState, type ReactElement } from 'react';

export default function Running(): ReactElement {
  const [running, setRunning] = useState(true);
  return (
    <Composer
      label="Follow-up question"
      placeholder={running ? 'An answer arrives' : 'Send a message'}
      running={running}
      onStop={() => setRunning(false)}
      onSend={() => setRunning(true)}
    />
  );
}
