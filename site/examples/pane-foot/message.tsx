import { Composer, Step, StepList, type ComposerLive } from '@nodaic/chat';
import { Button, Pane, PaneFoot, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './pane-foot.css';

const live: ComposerLive = {
  state: 'Thinking',
  time: '15s',
  detail: (
    <StepList>
      <Step title="Read the page" time="4s" />
      <Step title="Check the links" state="running" time="11s" />
    </StepList>
  ),
  progress: {
    label: 'Tasks',
    text: '3 of 8',
    states: [
      { value: 'done', label: 'done', tone: 'success' },
      { value: 'open', label: 'open', free: true },
    ],
    items: ['done', 'done', 'done', 'open', 'open', 'open', 'open', 'open'],
  },
};

export default function Message(): ReactElement {
  const [sent, setSent] = useState('nothing');
  const [works, setWorks] = useState(true);
  return (
    <Pane label="All changes" className="example-foot-wide">
      <Text>Sent: {sent}</Text>
      <PaneFoot
        fills
        start={
          <Composer
            inline
            label="Message"
            placeholder="Guide this turn"
            live={works ? live : undefined}
            running={works}
            onStop={() => setWorks(false)}
            sendWhileRunning
            onSend={setSent}
          />
        }
        note="36 files not saved"
      >
        <Button variant="primary">Publish</Button>
      </PaneFoot>
    </Pane>
  );
}
