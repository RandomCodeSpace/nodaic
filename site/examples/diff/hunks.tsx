import { ArrowLeftIcon, Diff, type DiffHunk } from '@nodaic/ui';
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

export default function Hunks(): ReactElement {
  const [hunks, setHunks] = useState(first);
  return (
    <Diff
      path="README.md"
      hunks={hunks}
      hunkActions={(hunk) => [
        {
          label: 'Undo',
          icon: <ArrowLeftIcon />,
          onClick: () => setHunks(hunks.filter((other) => other !== hunk)),
          ...(hunk.oldStart === 30 && { offReason: 'The license is necessary.' }),
        },
      ]}
    />
  );
}
