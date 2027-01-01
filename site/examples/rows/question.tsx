import { Button, Rows, Stack, Text, type RowItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

const drafts: RowItem[] = [
  { id: 'plan', title: 'Plan for May', detail: 'today', wide: { lines: ['3 changes are not saved'] } },
  { id: 'letter', title: 'Letter to the bank', detail: 'Monday', wide: { lines: ['All is saved'] } },
];

const question = (keep: () => void, remove: () => void): ReactElement => (
  <>
    <Text size="s">The 3 changes are saved nowhere else.</Text>
    <Stack direction="row" gap="s">
      <Button size="small" onClick={keep}>
        Keep it
      </Button>
      <Button size="small" onClick={remove}>
        Remove it
      </Button>
    </Stack>
  </>
);

export default function Drafts(): ReactElement {
  const [rows, setRows] = useState(drafts);
  const [asked, setAsked] = useState<string | null>(null);
  const remove = (id: string): void => {
    setRows((all) => all.filter((row) => row.id !== id));
    setAsked(null);
  };
  return (
    <div className="example-rows-window">
      <div className="example-rows-page">
        <Rows
          label="Drafts"
          rows={rows}
          empty="No drafts."
          wide={240}
          onOpen={() => undefined}
          buttonsOf={(id) => [
            { value: 'remove', label: 'Remove', off: asked === id ? 'Answer the question first' : undefined },
          ]}
          onAction={(_, id) => (id === 'plan' ? setAsked(id) : remove(id))}
          opened={asked}
          onOpenedChange={setAsked}
          contentOf={(id) =>
            question(
              () => setAsked(null),
              () => remove(id),
            )
          }
        />
      </div>
    </div>
  );
}
