import { Timeline, TimelineItem } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function History(): ReactElement {
  return (
    <Timeline aria-label="Deployment">
      <TimelineItem title="Build started" time={<time dateTime="2026-12-28T09:12">28 December, 09:12</time>}>
        Amara Diallo pushed to main.
      </TimelineItem>
      <TimelineItem title="Tests passed" time={<time dateTime="2026-12-28T09:16">28 December, 09:16</time>} />
      <TimelineItem title="Published" time={<time dateTime="2026-12-28T09:20">28 December, 09:20</time>}>
        Version 2.4.0 is in Frankfurt.
      </TimelineItem>
    </Timeline>
  );
}
