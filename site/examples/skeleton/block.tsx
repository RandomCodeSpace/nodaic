import { Card, Skeleton } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Loading(): ReactElement {
  return (
    <Card title="Plan of the house" aria-busy="true">
      <Skeleton size="block" />
      <Skeleton lines={2} />
    </Card>
  );
}
