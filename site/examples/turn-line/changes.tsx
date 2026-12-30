import { Step, StepList, TurnLine } from '@nodaic/chat';
import { DiffCount, Dialog, Duration } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Turn(): ReactElement {
  const [files, setFiles] = useState(false);
  return (
    <>
      <TurnLine
        time={<Duration value={1_680_000} short />}
        changes={{ files: 2, added: 52, removed: 3, onOpen: () => setFiles(true) }}
        detail={
          <StepList>
            <Step title="Read" file="src/total.ts" result="96 lines" />
            <Step title="Changed" file="src/total.ts" result={<DiffCount added={50} removed={1} />} />
            <Step title="Changed" file="src/report.ts" result={<DiffCount added={2} removed={2} />} />
          </StepList>
        }
      />
      <Dialog open={files} onOpenChange={setFiles} title="Changes">
        <p>src/total.ts and src/report.ts</p>
      </Dialog>
    </>
  );
}
