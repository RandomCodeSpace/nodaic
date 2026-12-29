import { Welcome } from '@nodaic/chat';
import { Avatar } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Support(): ReactElement {
  return (
    <Welcome
      level={3}
      mark={<Avatar name="Harbor Support" size="l" />}
      title="Harbor Support"
      description="We usually answer in a few minutes."
    />
  );
}
