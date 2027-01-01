import { ChangedFiles, type ChangedFile } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files: ChangedFile[] = [
  { path: 'src/templates/page.html', added: 1, removed: 1 },
  { path: 'src/assets/theme.css', added: 24, removed: 6 },
  { path: 'tests/contrast.test.ts', added: 118, removed: 0 },
];

export default function Files(): ReactElement {
  const [open, setOpen] = useState('src/assets/theme.css');
  return <ChangedFiles label="Changed files" files={files} current={open} onOpen={setOpen} />;
}
