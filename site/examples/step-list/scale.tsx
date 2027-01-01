import { Step, StepList } from '@nodaic/chat';
import { Code, DiffCount, Duration, EditIcon, FileIcon, SystemIcon, UsersIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Scale(): ReactElement {
  return (
    <StepList
      label="Work on the report"
      scale={{ length: 90_000 }}
      head={{ text: '5 steps', failed: '1 failed', from: '14:01', to: 'now', total: '1m' }}
    >
      <Step
        icon={<FileIcon />}
        subject="Read"
        title="3 files"
        at={0}
        took={4000}
        time={<Duration value={4000} short />}
      />
      <Step
        icon={<EditIcon />}
        subject="Changed"
        title={<Code>total.ts</Code>}
        result={<DiffCount added={12} removed={3} />}
        at={9000}
        took={2000}
        barTone="success"
        time={<Duration value={2000} short />}
      />
      <Step
        icon={<SystemIcon />}
        subject="Ran"
        title={<Code>npm test</Code>}
        state="failed"
        result="2 failed"
        tone="danger"
        at={14_000}
        took={31_000}
        time={<Duration value={31_000} short />}
        detail={<p>The total of March has a wrong sign.</p>}
      />
      <Step
        icon={<UsersIcon />}
        subject="Started"
        title="an agent that looks for the same fault"
        state="running"
        at={40_000}
        time={<Duration value={50_000} short />}
      />
      <Step
        icon={<SystemIcon />}
        subject="Runs"
        title={<Code>npm test</Code>}
        state="running"
        at={72_000}
        time={<Duration value={18_000} short />}
      />
    </StepList>
  );
}
