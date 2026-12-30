import { Composer } from '@nodaic/chat';
import { Progress, Tabs } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Usage(): ReactElement {
  return (
    <section aria-label="Usage">
      <Tabs label="Months" defaultValue="a" options={[{ value: 'a', label: 'May', content: 'Text' }]} />
      <Progress label="Used" value={40} />
      <Composer label="Question" onSend={() => undefined} />
    </section>
  );
}
