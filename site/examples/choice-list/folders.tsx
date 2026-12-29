import { Button, ChoiceList, Stack, Text } from '@nodaic/ui';
import { useMemo, useState, type ReactElement } from 'react';

const start = ['/code', '/code/api', '/code/api/docs', '/code/web', '/music', '/photos', '/photos/2026'];
const parentOf = (path: string): string => path.slice(0, path.lastIndexOf('/'));

export default function Folders(): ReactElement {
  const [all, setAll] = useState(start);
  const [folder, setFolder] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [naming, setNaming] = useState(false);
  const [result, setResult] = useState('None');
  const options = useMemo(
    () =>
      all
        .filter((path) => parentOf(path) === folder)
        .map((path) => ({ value: path, label: path.slice(folder.length + 1) })),
    [all, folder],
  );
  const open = (path: string, select: string | null): void => {
    setFolder(path);
    setSelected(select);
  };
  const newName = {
    label: 'Name of the new folder',
    onDone: (name: string | null) => {
      setNaming(false);
      if (name === null) return;
      setAll([...all, `${folder}/${name}`]);
      setSelected(`${folder}/${name}`);
    },
  };
  return (
    <Stack>
      <ChoiceList
        label="Folders"
        title={folder === '' ? 'All folders' : folder}
        options={options}
        empty="This folder has no folders in it."
        arrow
        value={selected}
        onValueChange={setSelected}
        onTake={(path) => open(path, null)}
        onBack={() => {
          if (folder !== '') open(parentOf(folder), folder);
        }}
        onConfirm={(path) => setResult(path ?? folder)}
        newName={naming ? newName : undefined}
        hints={[
          { keys: 'Enter', label: 'Open' },
          { keys: '⌫', label: 'Up' },
          { keys: 'Ctrl+Enter', label: 'Use' },
        ]}
      />
      <Stack direction="row" gap="s">
        <Button onClick={() => setNaming(true)}>New folder</Button>
        <Button variant="primary" onClick={() => setResult(selected ?? folder)}>
          Use this folder
        </Button>
      </Stack>
      <Text>Folder: {result}</Text>
    </Stack>
  );
}
