import { Button, Tabs } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { Price } from './common/index.ts';

export default function Settings(): ReactElement {
  return (
    <section aria-label="Settings">
      <Price value={1.005} />
      <Tabs
        label="Parts"
        defaultValue="a"
        options={[{ value: 'a', label: 'General', content: <Button>Save</Button> }]}
      />
    </section>
  );
}
