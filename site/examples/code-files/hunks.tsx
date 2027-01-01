import { ArrowLeftIcon, CodeFiles, withMoreLines, type DiffHunk } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const first: DiffHunk[] = [
  {
    oldStart: 1,
    newStart: 1,
    title: 'the title',
    lines: [
      { kind: 'removed', text: '# My project' },
      { kind: 'added', text: '# Weather station' },
    ],
  },
  {
    oldStart: 30,
    newStart: 30,
    title: 'the license',
    lines: [
      { kind: 'context', text: '## License' },
      { kind: 'added', text: 'MIT' },
    ],
  },
];

/** Your server gives these lines of the new file. */
const read = (from: number, to: number): string[] =>
  Array.from({ length: to - from + 1 }, (_, at) => `Line ${String(from + at)} of the text`);

export default function Hunks(): ReactElement {
  const [hunks, setHunks] = useState<readonly DiffHunk[]>(first);
  return (
    <CodeFiles
      label="Changes"
      files={[{ path: 'README.md', hunks }]}
      onMoreLines={(_path, from, to) => setHunks(withMoreLines(hunks, from, read(from, to)))}
      hunkActions={(hunk) => [
        {
          label: 'Undo',
          icon: <ArrowLeftIcon />,
          onClick: () => setHunks(hunks.filter((other) => other !== hunk)),
          ...(hunk.title === 'the license' && { offReason: 'The license is necessary.' }),
        },
      ]}
    />
  );
}
