import { Card, Skeleton, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Loading(): ReactElement {
  return (
    <Card title="Plan of the house" aria-busy="true">
      <Stack align="stretch">
        <Skeleton size="block" />
        <Skeleton lines={2} />
      </Stack>
    </Card>
  );
}
