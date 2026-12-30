import { Button, Card, EdgeBar, Spacer, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';
import './edge-bar.css';

const notes = [
  'The team closed 14 tasks this week.',
  'The import of the customers now takes 12 minutes. Before, it took one hour.',
  'Two users wrote that the export has no date in its name.',
  'The new server is ready. The change to it comes on Sunday.',
  'Ada reads the plan for May and answers on Tuesday.',
  'The weekly report failed one time, because a file was missing.',
  'The search finds a name also if one letter is wrong.',
];

export default function Notes(): ReactElement {
  return (
    <Card>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the keyboard must be able to scroll the box */}
      <section className="example-edge-bar" aria-label="Notes" tabIndex={0}>
        <EdgeBar side="top">
          <Text as="span" strong>
            Notes
          </Text>
          <Spacer />
          <Text as="span" tone="neutral">
            {notes.length}
          </Text>
        </EdgeBar>
        <Stack padding="m" gap="m">
          {notes.map((note) => (
            <Text key={note}>{note}</Text>
          ))}
        </Stack>
        <EdgeBar side="bottom">
          <Spacer />
          <Button size="small">New note</Button>
        </EdgeBar>
      </section>
    </Card>
  );
}
