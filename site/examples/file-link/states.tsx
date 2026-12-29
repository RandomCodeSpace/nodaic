import { FileLink, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function States(): ReactElement {
  const [busy, setBusy] = useState(false);
  const open = (): void => {
    setBusy(true);
    setTimeout(() => setBusy(false), 2000);
  };
  return (
    <Text>
      Press <FileLink path="src/total.ts" busy={busy} onClick={open} /> to open it. The file{' '}
      <FileLink path="src/old.ts" missing /> is not there.
    </Text>
  );
}
