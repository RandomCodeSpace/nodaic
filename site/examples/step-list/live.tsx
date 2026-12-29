import { Step, StepList } from '@nodaic/chat';
import { Button, Duration, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const titles = ['Read the invoices', 'Add the amounts', 'Write the report'];

export default function Work(): ReactElement {
  const [starts, setStarts] = useState<readonly number[]>([]);
  const next = (): void => setStarts(starts.length > titles.length ? [] : [...starts, Date.now()]);
  return (
    <Stack align="start">
      <StepList label="Work">
        {titles.map((title, index) => {
          const [start, end] = [starts[index], starts[index + 1]];
          if (start === undefined) return <Step key={title} title={title} state="waiting" />;
          if (end === undefined)
            return <Step key={title} title={title} state="running" time={<Duration since={start} />} />;
          return <Step key={title} title={title} time={<Duration value={end - start} />} />;
        })}
      </StepList>
      <Button onClick={next}>Next step</Button>
    </Stack>
  );
}
