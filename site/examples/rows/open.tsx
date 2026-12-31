import { Button, Rows, Stack, Text, type RowItem } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './rows.css';

const checks: RowItem[] = [
  { id: 'links', title: 'Check the links', state: { tone: 'danger', label: 'Failed', text: '2 are broken' } },
  { id: 'images', title: 'Check the images', state: { tone: 'work', label: 'Works', text: 'Page 14 of 20' } },
  { id: 'words', title: 'Check the words', detail: 'No fault' },
];
const results: Record<string, string> = {
  links: 'The pages "Plan" and "Prices" have a link to a page that is gone.',
  images: 'Each image needs a text for a screen reader. 13 pages have one at each image.',
  words: 'All 20 pages use the words of the list.',
};

const result = (id: string): ReactElement => (
  <Stack gap="s">
    <Text size="s">{results[id]}</Text>
    <Stack direction="row" gap="s">
      <Button size="small">Open the report</Button>
    </Stack>
  </Stack>
);

export default function Checks(): ReactElement {
  return (
    <div className="example-rows">
      <Rows label="Checks" rows={checks} defaultOpened="images" contentOf={result} />
    </div>
  );
}
