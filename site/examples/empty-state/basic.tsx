import { Button, EmptyState } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function NoRuns(): ReactElement {
  return (
    <EmptyState title="No runs yet" action={<Button variant="primary">Start a run</Button>}>
      A run builds the project and runs its tests.
    </EmptyState>
  );
}
