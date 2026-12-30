import { Diff, Heading, type DiffHunk } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './panel.css';

const hunks: DiffHunk[] = [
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
];

export default function Panel(): ReactElement {
  return (
    <section className="diff-panel">
      <div className="diff-panel-head">
        <Heading level={3}>The present change</Heading>
      </div>
      <Diff path="config.yml" hunks={hunks} variant="plain" />
    </section>
  );
}
