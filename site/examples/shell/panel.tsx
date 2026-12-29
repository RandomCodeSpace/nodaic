import { Bar, DescriptionList, Group, Heading, Shell, Tag, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './shell.css';

export default function Run(): ReactElement {
  return (
    <Shell
      className="example-shell"
      bar={<Bar brand={<span>Harbor</span>} />}
      panelLabel="Run details"
      panel={
        <Group title="Run 1482" size="large" aside={<Tag tone="success">Passed</Tag>}>
          <DescriptionList
            items={[
              { key: 'branch', label: 'Branch', value: 'main' },
              { key: 'time', label: 'Time', value: '4 min 6 s' },
            ]}
          />
        </Group>
      }
    >
      <div className="example-shell-content">
        <Heading level={3}>Log</Heading>
        <Text>All 24 steps passed.</Text>
      </div>
    </Shell>
  );
}
