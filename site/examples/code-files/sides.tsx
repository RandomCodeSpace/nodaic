import { CodeFiles, type CodeFile } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './panel.css';

const files: readonly CodeFile[] = [
  {
    path: 'config/server.yml',
    hunks: [
      {
        oldStart: 41,
        newStart: 41,
        lines: [
          { kind: 'context', text: 'server:' },
          { kind: 'removed', text: '  timeout: 30' },
          { kind: 'added', text: '  timeout: 120' },
          { kind: 'added', text: '  retries: 3' },
          { kind: 'context', text: '  port: 8080' },
        ],
      },
    ],
  },
];

export default function Sides(): ReactElement {
  return (
    <section className="code-files-panel" aria-label="Changes">
      <CodeFiles label="The changes" variant="sheet" sideBySide files={files} />
    </section>
  );
}
