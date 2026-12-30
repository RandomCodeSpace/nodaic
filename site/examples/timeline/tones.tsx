import { Tag, Timeline, TimelineItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Incident(): ReactElement {
  return (
    <Timeline aria-label="Incident">
      <TimelineItem
        tone="danger"
        title="Payments failed"
        time="14:02"
        state={<Tag tone="danger">Fault</Tag>}
      />
      <TimelineItem
        tone="warning"
        title="Slow answers"
        time="14:11"
        state={<Tag tone="warning">Warning</Tag>}
      />
      <TimelineItem
        tone="success"
        title="The old version runs again"
        time="14:37"
        state={<Tag tone="success">Fixed</Tag>}
      >
        No payment is lost.
      </TimelineItem>
    </Timeline>
  );
}
