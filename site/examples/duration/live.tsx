import { Button, Duration, Spinner, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Copy(): ReactElement {
  const [start, setStart] = useState<number | null>(null);
  const [time, setTime] = useState(0);
  const press = (): void => {
    if (start !== null) setTime(Date.now() - start);
    setStart(start === null ? Date.now() : null);
  };
  return (
    <Stack direction="row" gap="s">
      <Button onClick={press}>{start === null ? 'Start the copy' : 'Stop the copy'}</Button>
      {start === null ? null : <Spinner kind="dots" />}
      <Text>{start === null ? <Duration value={time} /> : <Duration since={start} />}</Text>
    </Stack>
  );
}
