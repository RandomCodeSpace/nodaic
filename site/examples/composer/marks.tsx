import { Composer, type ComposerMark } from '@nodaic/chat';
import type { ReactElement } from 'react';

// The function is outside of the component, so it stays the same.
function marks(text: string): ComposerMark[] {
  return [...text.matchAll(/[/@]\w+/g)].map((word) => ({
    from: word.index,
    to: word.index + word[0].length,
    tone: word[0].startsWith('/') ? 'info' : 'success',
  }));
}

export default function Marks(): ReactElement {
  return (
    <Composer
      label="Command"
      defaultValue="Ask @amara to do a /release of the table."
      marks={marks}
      onSend={() => undefined}
    />
  );
}
