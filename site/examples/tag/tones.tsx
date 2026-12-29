import { Stack, Tag } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Tones(): ReactElement {
  return (
    <Stack direction="row" gap="s" wrap>
      <Tag>Draft</Tag>
      <Tag tone="info">Running</Tag>
      <Tag tone="success">Passed</Tag>
      <Tag tone="warning">Flaky</Tag>
      <Tag tone="attention">Needs a review</Tag>
      <Tag tone="danger">Failed</Tag>
    </Stack>
  );
}
