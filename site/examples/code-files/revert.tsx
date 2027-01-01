import { CodeFiles, type CodeReverted, type DiffHunk } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const path = 'theme.css';
const hunks: readonly DiffHunk[] = [
  {
    oldStart: 3,
    newStart: 3,
    lines: [
      { kind: 'context', text: ':root {' },
      { kind: 'removed', text: '  --muted: #999;' },
      { kind: 'added', text: '  --muted: #6b6560;' },
      { kind: 'context', text: '}' },
    ],
  },
  {
    oldStart: 38,
    newStart: 38,
    lines: [
      { kind: 'context', text: 'a:hover { text-decoration: underline; }' },
      { kind: 'added', text: ':focus-visible { outline: 2px solid; }' },
    ],
  },
];
const countOf = ({ lines }: DiffHunk, kind: string): number =>
  lines.filter((line) => line.kind === kind).length;

export default function Revert(): ReactElement {
  const [reverted, setReverted] = useState<readonly CodeReverted[]>([]);
  return (
    <CodeFiles
      label="Changes"
      files={[{ path, hunks: hunks.filter((hunk) => !reverted.some(({ line }) => line === hunk.oldStart)) }]}
      reverted={reverted}
      onUndoRevert={({ id }) => setReverted(reverted.filter((part) => part.id !== id))}
      hunkActions={(hunk) => [
        {
          label: 'Revert',
          onClick: () =>
            setReverted([
              ...reverted,
              {
                id: `${path} ${String(hunk.oldStart)}`,
                path,
                line: hunk.oldStart,
                added: countOf(hunk, 'added'),
                removed: countOf(hunk, 'removed'),
              },
            ]),
        },
      ]}
    />
  );
}
