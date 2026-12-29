import { Separator, Stack, Stat } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Totals(): ReactElement {
  return (
    <Stack direction="row" gap="l" align="stretch" wrap>
      <Stat label="Open invoices" value="7" />
      <Separator orientation="vertical" />
      <Stat label="Paid this month" value="32" />
    </Stack>
  );
}
