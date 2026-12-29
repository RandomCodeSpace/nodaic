import { Avatar, HoverCard, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Person(): ReactElement {
  return (
    <HoverCard
      href="#properties"
      preview={
        <Stack direction="row">
          <Avatar name="Amara Diallo" />
          <Text>Amara Diallo, platform team</Text>
        </Stack>
      }
    >
      Amara Diallo
    </HoverCard>
  );
}
