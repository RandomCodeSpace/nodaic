import { List, ListItem, PathField, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const folders = ['archive', 'notes', 'reports', 'scratch'];

export default function ChooseFolder(): ReactElement {
  const [path, setPath] = useState('/home/ada/projects');
  const [text, setText] = useState('');
  return (
    <Stack gap="s" align="stretch">
      <PathField
        label="Folder"
        placeholder="Type a folder name, or paste a path"
        value={path}
        onValueChange={setPath}
        onTextChange={setText}
      />
      <List compact aria-label="Folders">
        {folders
          // A complete path is no name.
          .filter((name) => text.startsWith('/') || name.startsWith(text))
          .map((name) => (
            <ListItem key={name} title={name} />
          ))}
      </List>
    </Stack>
  );
}
