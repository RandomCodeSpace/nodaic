import { Button, Spinner, Stack, Text } from '@nodaic/ui';
import { useEffect, useState, type ReactElement } from 'react';

export default function Runs(): ReactElement {
  const [wait, setWait] = useState(0);
  useEffect(() => {
    if (wait === 0) return undefined;
    const timer = setTimeout(() => setWait(0), wait);
    return () => clearTimeout(timer);
  }, [wait]);
  return (
    <Stack direction="row">
      <Button onClick={() => setWait(150)}>Load fast</Button>
      <Button onClick={() => setWait(2000)}>Load slowly</Button>
      {wait > 0 ? <Spinner key={wait} late label="Loading the runs" /> : <Text>8 runs</Text>}
    </Stack>
  );
}
