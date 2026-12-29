import { Timeline, TimelineItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Incident(): ReactElement {
  return (
    <Timeline aria-label="Incident">
      <TimelineItem tone="danger" title="Fault: payments failed" time="14:02" />
      <TimelineItem tone="warning" title="Warning: slow answers" time="14:11" />
      <TimelineItem tone="success" title="Fixed" time="14:37">
        The old version runs again.
      </TimelineItem>
    </Timeline>
  );
}
