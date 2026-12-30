import { Composer } from '@nodaic/chat';
import { Progress, Tabs } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { Size } from './common/index.ts';

export default function Usage(): ReactElement {
  return (
    <section aria-label="Usage">
      <Size value={3} />
      <Tabs label="Months" defaultValue="a" options={[{ value: 'a', label: 'May', content: 'Text' }]} />
      <Progress label="Used" value={40} />
      <Composer label="Question" onSend={() => undefined} />
    </section>
  );
}
