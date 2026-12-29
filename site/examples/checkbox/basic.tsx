import { Checkbox } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function ReportOptions(): ReactElement {
  return (
    <div>
      <Checkbox defaultChecked>Include the test results</Checkbox>
      <Checkbox>Send a copy to me</Checkbox>
    </div>
  );
}
