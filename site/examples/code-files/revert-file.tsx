import { Button, CodeFiles, type CodeFile, type CodeReverted } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './panel.css';

const fileOf = (path: string, before: string, after: string): CodeFile => ({
  path,
  added: 1,
  removed: 1,
  hunks: [
    {
      oldStart: 4,
      newStart: 4,
      lines: [
        { kind: 'removed', text: before },
        { kind: 'added', text: after },
      ],
    },
  ],
});
const files: readonly CodeFile[] = [
  fileOf('styles/theme.css', '  --muted: #999;', '  --muted: #6b6560;'),
  fileOf('styles/theme.dark.css', '  --muted: #777;', '  --muted: #a8a29a;'),
  fileOf('templates/post.html', '<div class="title">', '<h1>'),
];

export default function RevertFile(): ReactElement {
  const [reverted, setReverted] = useState<readonly CodeReverted[]>([]);
  const left = files.filter(({ path }) => !reverted.some((each) => each.path === path));
  const revert = (path: string): void => {
    const at = left.findIndex((file) => file.path === path);
    setReverted([...reverted, { id: path, path, after: left[at - 1]?.path, added: 1, removed: 1 }]);
  };
  const button = ({ path }: CodeFile): ReactElement => (
    <Button size="tiny" variant="quiet" tone="neutral" onClick={() => revert(path)}>
      Revert
    </Button>
  );
  return (
    <section className="code-files-panel" aria-label="Changes">
      <CodeFiles
        label="The changes"
        variant="sheet"
        files={left}
        reverted={reverted}
        onUndoRevert={({ id }) => setReverted(reverted.filter((each) => each.id !== id))}
        aside={button}
      />
    </section>
  );
}
