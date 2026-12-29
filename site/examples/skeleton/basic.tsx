import { Button, Skeleton, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Summary(): ReactElement {
  const [loading, setLoading] = useState(true);
  return (
    <Stack>
      {loading ? <Skeleton lines={3} /> : <Text>24 steps passed in 4 min 6 s.</Text>}
      <Stack direction="row">
        <Button onClick={() => setLoading((now) => !now)}>{loading ? 'Show the text' : 'Load again'}</Button>
      </Stack>
    </Stack>
  );
}
