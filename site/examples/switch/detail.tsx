import { Switch } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Extras(): ReactElement {
  return (
    <div>
      <Switch detail="12 EUR">Larger build machines</Switch>
      <Switch detail="Included">Keep logs for 90 days</Switch>
    </div>
  );
}
