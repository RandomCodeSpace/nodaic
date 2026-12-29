import { Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Summary(): ReactElement {
  return (
    <Text lines={2}>
      This release moves the session store to a new database. Each user must sign in one time after the
      update. The old store stays for seven days, so that a return to the old version is possible. Then the
      job that runs each night removes it. Ask the platform team before you change the date.
    </Text>
  );
}
