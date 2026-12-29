import { DocumentTabPanel, DocumentTabs, Stack, Text, type DocumentTab } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files: DocumentTab[] = [
  { value: 'read', label: 'Overview', fixed: true },
  { value: 'app', label: 'app.tsx', tooltip: 'src/app.tsx' },
  { value: 'css', label: 'styles.css', tooltip: 'src/styles.css' },
  { value: 'test', label: 'test-of-the-application.tsx', tooltip: 'tests/test-of-the-application.tsx' },
];

export default function Editor(): ReactElement {
  const [open, setOpen] = useState(files);
  const [chosen, setChosen] = useState<string | undefined>('app');
  return (
    <Stack gap="s" align="stretch">
      <DocumentTabs
        id="editor"
        label="Open files"
        options={open}
        value={chosen}
        onValueChange={setChosen}
        onClose={(value) => setOpen((all) => all.filter((file) => file.value !== value))}
      />
      <DocumentTabPanel tabs="editor" value={chosen ?? ''}>
        <Text>This is the file {open.find((file) => file.value === chosen)?.label}.</Text>
      </DocumentTabPanel>
    </Stack>
  );
}
