import { CodeBlock } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Script(): ReactElement {
  return <CodeBlock title="release.sh" code={'pnpm check\npnpm build\ngit tag v2.4.0'} />;
}
