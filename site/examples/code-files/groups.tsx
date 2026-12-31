import { CodeFiles, type CodeGroup } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './panel.css';

const path = 'config/server.yml';
const groups: readonly CodeGroup[] = [
  {
    id: 'open',
    title: 'Not committed',
    detail: '1 file',
    files: [
      {
        path,
        hunks: [
          {
            oldStart: 42,
            newStart: 42,
            lines: [
              { kind: 'context', text: '  timeout: 120' },
              { kind: 'added', text: '  retries: 3' },
              { kind: 'context', text: '  port: 8080' },
            ],
          },
        ],
      },
    ],
  },
  {
    id: 'done',
    title: 'Committed',
    detail: '1 file, 2 commits',
    content: (
      <ul className="code-files-commits">
        <li>
          <code>4c1d9e2</code> Wait longer for the server
        </li>
        <li>
          <code>8a07b3f</code> Name the port
        </li>
      </ul>
    ),
    files: [
      {
        path,
        hunks: [
          {
            oldStart: 41,
            newStart: 41,
            lines: [
              { kind: 'context', text: 'server:' },
              { kind: 'removed', text: '  timeout: 30' },
              { kind: 'added', text: '  timeout: 120' },
              { kind: 'added', text: '  port: 8080' },
            ],
          },
        ],
      },
    ],
  },
];

export default function Groups(): ReactElement {
  return (
    <section className="code-files-panel" aria-label="Changes">
      <CodeFiles label="The changes" variant="sheet" groups={groups} />
    </section>
  );
}
