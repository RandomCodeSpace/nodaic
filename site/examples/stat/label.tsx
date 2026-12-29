import { Stat } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function German(): ReactElement {
  return (
    <div lang="de">
      <Stat
        label="Offene Rechnungen"
        value="7"
        change="2 seit gestern"
        direction="down"
        directionLabel="Weniger:"
        tone="success"
      />
    </div>
  );
}
