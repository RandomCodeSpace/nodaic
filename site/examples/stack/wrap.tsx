import { Stack, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

const topics = ['payments', 'typescript', 'postgresql', 'webhooks', 'audit', 'internal', 'deprecated'];

export default function Topics(): ReactElement {
  return (
    <Stack direction="row" gap="s" wrap>
      {topics.map((topic) => (
        <Tag key={topic}>{topic}</Tag>
      ))}
    </Stack>
  );
}
