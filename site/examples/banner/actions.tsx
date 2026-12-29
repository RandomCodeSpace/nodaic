import { Banner, Button } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Trial(): ReactElement {
  return (
    <Banner tone="warning" title="Your trial ends in 3 days" actions={<Button size="small">Upgrade</Button>}>
      Projects stay, but runs stop.
    </Banner>
  );
}
