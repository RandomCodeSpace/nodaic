import { Composer } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Off(): ReactElement {
  return (
    <Composer
      label="Message to a small model"
      defaultValue="What is in this picture?"
      canSend={false}
      reason="The connection is away. Your text stays here."
      onFiles={() => undefined}
      filesOff="This model reads only text."
      onSend={() => undefined}
    />
  );
}
