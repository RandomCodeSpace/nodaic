import { Disclosure, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Questions(): ReactElement {
  return (
    <Stack gap="s">
      <Disclosure name="questions" summary="Where are the logs?">
        <Text>Each run keeps its log for 30 days.</Text>
      </Disclosure>
      <Disclosure name="questions" summary="Who can publish?">
        <Text>Only an owner of the project can publish.</Text>
      </Disclosure>
    </Stack>
  );
}
