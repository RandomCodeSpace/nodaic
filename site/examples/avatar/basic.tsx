import { Avatar, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function People(): ReactElement {
  return (
    <Stack direction="row" gap="s">
      <Avatar name="Amara Diallo" size="s" />
      <Avatar name="Jon Bell" />
      <Avatar name="Priya Nair" size="l" />
    </Stack>
  );
}
