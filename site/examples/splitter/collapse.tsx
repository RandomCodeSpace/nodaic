import { Splitter, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Inspector(): ReactElement {
  return (
    <Splitter
      defaultValue={[65, 35]}
      panes={[
        { label: 'Canvas', min: 30, content: <Text>Pipeline with 6 steps</Text> },
        { label: 'Inspector', min: 20, collapsible: true, content: <Text>Step: run the tests</Text> },
      ]}
    />
  );
}
