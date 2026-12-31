import { CodeFiles, Heading, type CodeFile } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './panel.css';

const files: CodeFile[] = [
  {
    path: 'server.yml',
    hunks: [
      {
        oldStart: 41,
        newStart: 41,
        title: 'server',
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

export default function Panel(): ReactElement {
  return (
    <section className="code-files-panel">
      <div className="code-files-panel-head">
        <Heading level={3}>The present change</Heading>
      </div>
      <CodeFiles label="The present change" files={files} variant="plain" />
    </section>
  );
}
