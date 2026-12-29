import { Tabs, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Run(): ReactElement {
  return (
    <Tabs
      label="Parts of the run"
      defaultValue="steps"
      options={[
        { value: 'steps', label: 'Steps', content: <Text>24 steps passed.</Text> },
        { value: 'log', label: 'Log', content: <Text>The log has 1,200 lines.</Text> },
        { value: 'files', label: 'Files', content: <Text>No files.</Text>, disabled: true },
      ]}
    />
  );
}
