import { Button, Popover, Stack, Switch } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Notices(): ReactElement {
  return (
    <Stack align="start">
      <Popover trigger={<Button>Notices</Button>} title="Send a notice">
        <Switch defaultChecked>When a run fails</Switch>
        <Switch>When a run passes</Switch>
      </Popover>
    </Stack>
  );
}
