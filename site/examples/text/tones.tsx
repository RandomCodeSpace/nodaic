import { Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function States(): ReactElement {
  return (
    <>
      <Text tone="success">Passed: the backup is complete.</Text>
      <Text tone="warning">Warning: the certificate ends in 9 days.</Text>
      <Text tone="danger">Failed: the deployment stopped at step 4.</Text>
    </>
  );
}
