import { Fieldset, Checkbox } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Filters(): ReactElement {
  return (
    <Fieldset legend="State of the run">
      <Checkbox defaultChecked detail="41">
        Passed
      </Checkbox>
      <Checkbox defaultChecked detail="3">
        Failed
      </Checkbox>
      <Checkbox detail="0" disabled>
        Stopped
      </Checkbox>
    </Fieldset>
  );
}
