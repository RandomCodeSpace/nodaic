import { Composer } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Ghost(): ReactElement {
  return (
    <Composer
      label="Next step"
      ghostText="Run the tests again and write a report."
      onSend={() => undefined}
    />
  );
}
