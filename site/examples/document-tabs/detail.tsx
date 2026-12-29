import { DocumentTabPanel, DocumentTabs, Stack, Text, type DocumentTab } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const added = (
  <>
    <Text as="span" tone="success">
      +12
    </Text>{' '}
    <Text as="span" tone="danger">
      −3
    </Text>
  </>
);

const runs: DocumentTab[] = [
  { value: 'tests', label: 'Tests', detail: '3/7' },
  { value: 'page', label: 'page.tsx', detail: added },
  { value: 'command', label: 'pnpm run test:browser --project chromium', shrinks: true },
  { value: 'guide', label: 'how-to-write-a-component.md' },
];

export default function Runs(): ReactElement {
  const [open, setOpen] = useState(runs);
  const [chosen, setChosen] = useState<string | undefined>('tests');
  return (
    <Stack gap="s" align="stretch">
      <DocumentTabs
        id="runs"
        label="Open runs"
        options={open}
        value={chosen}
        onValueChange={setChosen}
        onClose={(value) => setOpen((all) => all.filter((run) => run.value !== value))}
      />
      <DocumentTabPanel tabs="runs" value={chosen ?? ''}>
        <Text>Make the window narrow. The command gives up its width first.</Text>
      </DocumentTabPanel>
    </Stack>
  );
}
