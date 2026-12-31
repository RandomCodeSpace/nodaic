import { CodeFiles, type CodeFile } from '@nodaic/ui';
import type { ReactElement } from 'react';

const files: CodeFile[] = [
  { path: 'src/search.ts', state: 'loading' },
  { path: 'pnpm-lock.yaml', state: 'large', added: 812, removed: 340 },
  { path: 'public/photo.jpg', status: 'added', state: 'binary' },
  { path: 'docs/start.md', oldPath: 'docs/intro.md', status: 'renamed', state: 'unchanged' },
  { path: 'src/menu.ts', state: 'whitespace' },
  {
    path: 'data/cities.csv',
    state: 'cut',
    added: 48_210,
    hunks: [{ oldStart: 1, newStart: 1, lines: [{ kind: 'added', text: 'Aachen,Germany' }] }],
  },
  { path: 'src/start.ts', state: 'failed' },
];

export default function States(): ReactElement {
  return <CodeFiles label="Changes" files={files} onNeedLines={() => undefined} />;
}
