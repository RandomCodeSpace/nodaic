import { Switch } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Settings(): ReactElement {
  return (
    <div>
      <Switch defaultChecked>Run on each push</Switch>
      <Switch>Send a message when a run fails</Switch>
    </div>
  );
}
