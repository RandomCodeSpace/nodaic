import { Stack, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Invoices(): ReactElement {
  return (
    <Stack direction="row" gap="s" wrap>
      <Tag tone="success">Paid</Tag>
      <Tag tone="warning">Due soon</Tag>
      <Tag tone="danger">Overdue</Tag>
    </Stack>
  );
}
