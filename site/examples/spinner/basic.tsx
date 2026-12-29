import { Spinner, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Waiting(): ReactElement {
  return (
    <Stack align="start">
      <Spinner label="Loading the runs" />
      <Stack direction="row" gap="s">
        <Spinner />
        <Text>The build is in the queue.</Text>
      </Stack>
    </Stack>
  );
}
