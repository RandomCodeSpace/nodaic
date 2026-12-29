import { TurnLine } from '@nodaic/chat';
import { Button, Duration, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Live(): ReactElement {
  const [start, setStart] = useState<number | null>(null);
  const [time, setTime] = useState(72_000);
  const press = (): void => {
    if (start !== null) setTime(Date.now() - start);
    setStart(start === null ? Date.now() : null);
  };
  return (
    <Stack align="start">
      <TurnLine
        state={start === null ? 'done' : 'running'}
        doing="Adds the invoices"
        time={start === null ? <Duration value={time} /> : <Duration since={start} />}
        changes={start === null ? { files: 1, added: 4 } : undefined}
        detail={<p>The details of the turn</p>}
      />
      <Button onClick={press}>{start === null ? 'Start a turn' : 'End the turn'}</Button>
    </Stack>
  );
}
