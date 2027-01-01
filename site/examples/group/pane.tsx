import { Button, DescriptionList, Group, PanePage } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Usage(): ReactElement {
  return (
    <PanePage title="Usage" onBack={() => undefined}>
      <Group
        size="pane"
        level={3}
        title="Budget"
        detail="No limit"
        aside={<Button size="small">Set a budget</Button>}
      />
      <Group size="pane" level={3} title="This run" aside="1.8 credits, 2 requests">
        <DescriptionList
          orientation="between"
          items={[
            { key: 'in', label: 'Words in', detail: '318K from before', value: '412.3K' },
            { key: 'out', label: 'Words out', value: '6,420' },
          ]}
        />
      </Group>
    </PanePage>
  );
}
