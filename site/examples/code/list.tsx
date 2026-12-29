import { Code, DescriptionList } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Settings(): ReactElement {
  return (
    <DescriptionList
      items={[
        { key: 'port', label: 'Port', value: <Code>8080</Code> },
        { key: 'file', label: 'Entry file', value: <Code>src/server.ts</Code> },
      ]}
    />
  );
}
