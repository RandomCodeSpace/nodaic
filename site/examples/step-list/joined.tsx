import { Step, StepList, StepPause } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Review(): ReactElement {
  return (
    <StepList label="Work on the invoices" clocks joined>
      <Step clock="9:05 AM" subject="Ada" title="read the invoices" result="12 files" />
      <Step
        clock="9:12 AM"
        subject="Ben"
        title="asked for the first month"
        result="March"
        strongResult
        detail={<p>You had this choice: January, February or March.</p>}
      />
      <StepPause>48 minutes without work</StepPause>
      <Step clock="10:00 AM" subject="Ada" title="writes the report" state="running" />
    </StepList>
  );
}
