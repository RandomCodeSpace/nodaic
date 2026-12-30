import { Actions, CopyButton } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Copies(): ReactElement {
  return (
    <Actions>
      <CopyButton showLabel label="Copy the code" text="4711-0815" />
      <CopyButton showLabel label="Copy as a table" text={() => ['Day,Runs', '1 March,12'].join('\n')} />
    </Actions>
  );
}
