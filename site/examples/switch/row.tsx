import { Stack, Switch, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Notices(): ReactElement {
  return (
    <Stack gap="xs">
      <Stack direction="row" align="center" gap="s">
        <Switch aria-labelledby="notice-fail" defaultChecked />
        <Text id="notice-fail">Send a message when a run fails</Text>
      </Stack>
      <Stack direction="row" align="center" gap="s">
        <Switch aria-labelledby="notice-pass" />
        <Text id="notice-pass">Send a message when a run passes</Text>
      </Stack>
    </Stack>
  );
}
