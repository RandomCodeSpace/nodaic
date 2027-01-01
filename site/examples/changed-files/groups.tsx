import { ChangedFiles, type ChangedGroup } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './files.css';

const groups: ChangedGroup[] = [
  {
    id: 'open',
    title: 'Not committed',
    files: [
      { path: 'assets/theme.css', added: 7, removed: 2, comments: 1 },
      { path: 'assets/theme.dark.css', added: 1, removed: 1 },
      { path: 'docs/colors.md', added: 64, removed: 0, viewed: true },
      ...Array.from({ length: 40 }, (_, at) => ({
        path: `templates/page-${String(at + 1)}.html`,
        added: (at * 5) % 23,
        removed: at % 4,
      })),
    ],
  },
  { id: 'done', title: 'Committed', files: [{ path: 'assets/theme.css', added: 3, removed: 0 }] },
];

export default function Files(): ReactElement {
  const [open, setOpen] = useState({ path: 'assets/theme.css', group: 'open' });
  return (
    <ChangedFiles
      className="example-files"
      label="Changed files"
      groups={groups}
      folders
      filterLabel="Filter by path"
      current={open.path}
      currentGroup={open.group}
      onOpen={(path, group = '') => setOpen({ path, group })}
    />
  );
}
