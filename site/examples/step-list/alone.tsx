import { Step } from '@nodaic/chat';
import { Duration, EyeIcon } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Alone(): ReactElement {
  return (
    <>
      <Step
        icon={<EyeIcon />}
        title="Thought about the totals"
        time={<Duration value={12_000} />}
        detail={<p>The report counts the credit notes two times.</p>}
      />
      <Step
        title="Which months do you need?"
        stateLabel="Answered"
        result="January to March"
        strongResult
        detail={<p>You had this choice: all months, January to March, or only March.</p>}
      />
    </>
  );
}
