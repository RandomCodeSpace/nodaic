import { List, ListItem, Segmented, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const content = {
  files: ['src/app.ts', 'src/login.ts', 'README.md'],
  commits: ['Add the login page', 'Correct the redirect'],
};

export default function Changes(): ReactElement {
  const [view, setView] = useState<keyof typeof content>('files');
  return (
    <Stack align="start">
      <Segmented
        aria-label="Changes"
        value={view}
        onValueChange={setView}
        options={[
          { value: 'files', label: 'Files' },
          { value: 'commits', label: 'Commits' },
        ]}
      />
      <List aria-label={view === 'files' ? 'Changed files' : 'Commits'}>
        {content[view].map((name) => (
          <ListItem key={name} title={name} />
        ))}
      </List>
    </Stack>
  );
}
