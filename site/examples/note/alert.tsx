import { Button, Note, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Lost(): ReactElement {
  const [lost, setLost] = useState(false);
  return (
    <Stack align="start">
      <Button onClick={() => setLost(!lost)}>Change the connection</Button>
      {lost ? (
        <Note tone="danger" title="Connection lost" role="alert">
          Your changes are not saved.
        </Note>
      ) : null}
    </Stack>
  );
}
