import { Segmented } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Period(): ReactElement {
  return (
    <Segmented
      wide
      label="Period"
      defaultValue="week"
      options={[
        { value: 'day', label: 'Day' },
        { value: 'week', label: 'Week' },
        { value: 'month', label: 'Month' },
      ]}
    />
  );
}
