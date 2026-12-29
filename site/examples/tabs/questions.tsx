import { Dot, Tabs, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Questions(): ReactElement {
  return (
    <Tabs
      label="Questions"
      defaultValue="store"
      end="1 of 3 answered"
      options={[
        {
          value: 'name',
          label: 'Name of the service',
          mark: <Dot tone="success" label="Answered" />,
          content: <Text>Copies</Text>,
        },
        {
          value: 'store',
          label: 'Which of the two stores must have the copies of the last year?',
          mark: <Dot tone="attention" label="Open" />,
          content: <Text>The new store costs less.</Text>,
        },
        {
          value: 'time',
          label: 'Time',
          mark: <Dot tone="attention" label="Open" />,
          content: <Text>Each night at 2.</Text>,
        },
      ]}
    />
  );
}
