import { Sources } from '@nodaic/chat';
import type { ReactElement } from 'react';

export default function Documents(): ReactElement {
  return (
    <Sources
      sources={[
        { title: 'Release notes 2.4.0', href: '#point-to-a-source-in-the-text', detail: 'docs' },
        { title: 'Configuration of the session', href: '#leave-out-an-address', detail: 'repository' },
      ]}
    />
  );
}
