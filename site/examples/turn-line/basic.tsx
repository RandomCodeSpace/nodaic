import { Step, StepList, TurnLine } from '@nodaic/chat';
import { Button, DiffCount, Duration } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Turn(): ReactElement {
  return (
    <TurnLine
      time={<Duration value={1_680_000} short />}
      changes={{ files: 2, added: 52, removed: 3 }}
      detail={
        <StepList>
          <Step title="Changed" file="src/total.ts" result={<DiffCount added={50} removed={1} />} />
          <Step title="Changed" file="src/report.ts" result={<DiffCount added={2} removed={2} />} />
        </StepList>
      }
      mainAction={<Button size="tiny">Undo</Button>}
    />
  );
}
