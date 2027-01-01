import { CodeFiles, Checkbox, Stack, type CodeFile } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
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
  const [isWanted, setWanted] = useState(true);
  const [isShown, setShown] = useState(false);
  return (
    <Stack>
      <Checkbox
        checked={isWanted}
        onCheckedChange={setWanted}
        help={isWanted && !isShown ? 'There is no room for it here' : undefined}
      >
        Side by side
      </Checkbox>
      <section className="code-files-panel">
        <CodeFiles
          label="The changes"
          variant="sheet"
          sideBySide={isWanted}
          onSideBySideChange={setShown}
          files={files}
        />
      </section>
    </Stack>
  );
}
