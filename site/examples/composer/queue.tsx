import { Composer } from '@nodaic/chat';
import { Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Queue(): ReactElement {
  const [running, setRunning] = useState(true);
  const [last, setLast] = useState('The answer arrives.');
  return (
    <>
      <Composer
        label="Next question"
        placeholder="Ask the next question"
        running={running}
        onStop={() => setRunning(false)}
        sendWhileRunning
        onSend={(text) => setLast(`Sent at once: ${text}`)}
        sendOptions={[
          { label: 'Put it in the queue', onSend: (text) => setLast(`In the queue: ${text}`) },
          { label: 'Send it tomorrow', onSend: (text) => setLast(`Tomorrow: ${text}`) },
        ]}
      />
      <Text tone="neutral" aria-live="polite">
        {last}
      </Text>
    </>
  );
}
