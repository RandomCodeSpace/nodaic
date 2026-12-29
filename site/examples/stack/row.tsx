import { Button, Heading, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Title(): ReactElement {
  return (
    <Stack direction="row" justify="between" wrap>
      <Heading level={3}>Invoices</Heading>
      <Button>New invoice</Button>
    </Stack>
  );
}
