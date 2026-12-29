import { ProgressCircle, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Sizes(): ReactElement {
  return (
    <Stack direction="row" gap="l">
      <ProgressCircle label="Small example" value={30} size="s" />
      <ProgressCircle label="Medium example" value={60} />
      <ProgressCircle label="Large example" value={90} size="l" tone="success">
        90%
      </ProgressCircle>
    </Stack>
  );
}
