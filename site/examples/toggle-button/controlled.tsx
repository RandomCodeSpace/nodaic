import { Stack, Text, ToggleButton } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function FailedOnly(): ReactElement {
  const [failed, setFailed] = useState(false);
  return (
    <Stack gap="s" align="start">
      <ToggleButton variant="quiet" pressed={failed} onPressedChange={setFailed}>
        Failed runs only
      </ToggleButton>
      <Text>{failed ? '2 runs are shown.' : '14 runs are shown.'}</Text>
    </Stack>
  );
}
