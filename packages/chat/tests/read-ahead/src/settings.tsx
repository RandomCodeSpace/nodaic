import { Button, Tabs } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Settings(): ReactElement {
  return (
    <section aria-label="Settings">
      <Tabs
        label="Parts"
        defaultValue="a"
        options={[{ value: 'a', label: 'General', content: <Button>Save</Button> }]}
      />
    </section>
  );
}
