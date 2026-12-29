import { EyeIcon, Note } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Tip(): ReactElement {
  return (
    <Note title="Look at the totals first" icon={<EyeIcon />}>
      The other pages use the same numbers.
    </Note>
  );
}
