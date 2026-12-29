import { FileCard } from '@nodaic/chat';
import { Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const all = [
  { name: 'runs.svg', size: 4200, picture: '/nodaic/pictures/runs.svg' },
  { name: 'report-of-the-costs-in-the-first-quarter.final.pdf', size: 482_000 },
  { name: 'log.txt', size: 1200 },
];

export default function Files(): ReactElement {
  const [files, setFiles] = useState(all);
  const [open, setOpen] = useState('none');
  return (
    <Stack gap="s">
      <Stack direction="row" gap="s" wrap>
        {files.map(({ name, size, picture }) => (
          <FileCard
            key={name}
            variant="line"
            name={name}
            size={size}
            preview={picture ? <img src={picture} alt="" /> : undefined}
            onOpen={() => setOpen(name)}
            onRemove={() => setFiles(files.filter((file) => file.name !== name))}
          />
        ))}
      </Stack>
      <output>Open file: {open}</output>
    </Stack>
  );
}
