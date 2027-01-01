import { Composer } from '@nodaic/chat';
import { Button, Spacer, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function OnlyToRead(): ReactElement {
  return (
    <Composer
      field={false}
      above={<Text>This conversation is in the archive. It takes no messages.</Text>}
      bar={
        <Stack direction="row" gap="xs" wrap>
          <Button variant="quiet">Copy the link</Button>
          <Spacer />
          <Button>Start a new one</Button>
          <Button variant="primary">Restore</Button>
        </Stack>
      }
    />
  );
}
