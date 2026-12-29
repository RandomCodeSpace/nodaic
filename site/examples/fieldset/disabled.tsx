import { Checkbox, Fieldset } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Notifications(): ReactElement {
  return (
    <Fieldset legend="Messages" hint="Your administrator set these values." disabled>
      <Checkbox defaultChecked>Failed runs</Checkbox>
      <Checkbox>Passed runs</Checkbox>
    </Fieldset>
  );
}
