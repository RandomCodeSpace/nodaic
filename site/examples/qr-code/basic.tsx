import { Link, QrCode, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const address = 'https://example.com/runs/1482';

export default function Phone(): ReactElement {
  return (
    <Stack align="start">
      <QrCode value={address} label="Open run 1482 on your phone" size="small" />
      <Link href={address}>{address}</Link>
    </Stack>
  );
}
