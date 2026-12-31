import { Composer } from '@nodaic/chat';
import { Button, Pane, PaneFoot, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './pane-foot.css';

export default function Message(): ReactElement {
  const [sent, setSent] = useState('nothing');
  return (
    <Pane label="All changes" className="example-foot-wide">
      <Text>Sent: {sent}</Text>
      <PaneFoot
        fills
        start={<Composer inline label="Message" placeholder="Write a message" onSend={setSent} />}
        note="36 files not saved"
      >
        <Button variant="primary">Publish</Button>
      </PaneFoot>
    </Pane>
  );
}
