import { Button, Checkbox, DescriptionList, Pane, PaneFoot, PaneQuestion, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './pane-foot.css';

const pages = Array.from({ length: 24 }, (_, at) => `Page ${String(at + 1)} of the handbook`);

export default function Publish(): ReactElement {
  const [open, setOpen] = useState(false);
  const [published, setPublished] = useState(false);
  return (
    <Pane label="Changes" className="example-foot">
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a person without a mouse scrolls it with the keys */}
      <div className="example-foot-content" role="group" aria-label="Pages" tabIndex={0}>
        {pages.map((page) => (
          <Text key={page}>{page}</Text>
        ))}
      </div>
      <PaneFoot start={<Button>Compare</Button>} note={published ? 'Published' : '24 pages not published'}>
        <PaneQuestion
          open={open}
          onOpenChange={setOpen}
          trigger={
            // While the question is open, its own button is the strong one.
            <Button variant={open ? 'secondary' : 'primary'}>Publish…</Button>
          }
          title="Publish the handbook?"
          confirmLabel="Publish"
          onConfirm={() => setPublished(true)}
        >
          <DescriptionList
            compact
            items={[
              { key: 'what', label: 'Pages', value: '24, on top of 2 versions' },
              { key: 'where', label: 'Address', value: 'handbook.example.com' },
            ]}
          />
          <Checkbox defaultChecked>Tell the readers</Checkbox>
        </PaneQuestion>
      </PaneFoot>
    </Pane>
  );
}
