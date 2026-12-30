import { EarlierSteps, Step, StepList, StepPause } from '@nodaic/chat';
import { DiffCount, Duration, EditIcon, FileIcon, SearchIcon, SystemIcon } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Report(): ReactElement {
  const [all, setAll] = useState(false);
  return (
    <StepList label="Work on the report" clocks>
      {all ? (
        <Step clock="09:13" icon={<FileIcon />} title="Read" file="docs/report.md" detail={<p>48 lines</p>} />
      ) : (
        <EarlierSteps count={1} onShow={() => setAll(true)} />
      )}
      <Step
        clock="09:14"
        icon={<SearchIcon />}
        title="Searched for the total"
        result="3 matches"
        time={<Duration value={400} />}
        detail={<p>invoice.ts, report.ts and total.ts</p>}
      />
      <Step
        clock="09:15"
        icon={<EditIcon />}
        title="Changed"
        file="src/reports/total.ts"
        result={<DiffCount added={12} removed={3} />}
        time={<Duration value={300} />}
      />
      <StepPause>2 hours without work</StepPause>
      <Step
        clock="11:20"
        icon={<SystemIcon />}
        title="Ran the tests"
        state="failed"
        result="2 failed"
        tone="danger"
        time={<Duration value={72_000} />}
        detail={<p>The total of March has a wrong sign.</p>}
      />
    </StepList>
  );
}
