import { ProgressCircle } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Backup(): ReactElement {
  return (
    <ProgressCircle label="Backup" value={68} size="l">
      68%
    </ProgressCircle>
  );
}
