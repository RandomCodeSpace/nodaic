import { Button, ChoiceList, Dialog, Dot, InputGroup, Stack, Tag, TextInput } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';

const all = [
  { value: 'api', label: 'api', group: 'Projects', detail: 'Open' },
  { value: 'web', label: 'web', group: 'Projects', detail: 'Closed' },
  { value: 'run-12', label: 'Run 12 of api', group: 'Runs', mark: <Dot tone="success" />, end: '2 min' },
  { value: 'run-11', label: 'Run 11 of web', group: 'Runs', mark: <Dot tone="danger" />, end: '1 h' },
  { value: 'ada', label: 'Ada Lovelace', group: 'People' },
];

function Search({ onDone }: { onDone: () => void }): ReactElement {
  const field = useRef<HTMLInputElement>(null);
  const [text, setText] = useState('');
  const [onlyRuns, setOnlyRuns] = useState(true);
  const found = all.filter(
    (row) => row.label.toLowerCase().includes(text.toLowerCase()) && (!onlyRuns || row.group === 'Runs'),
  );
  return (
    <Stack>
      <InputGroup start={onlyRuns ? <Tag>Runs</Tag> : undefined}>
        <TextInput
          ref={field}
          aria-label="Search"
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
      </InputGroup>
      <ChoiceList
        field={field}
        label="Results"
        title={found.length > 0 ? 'Results' : 'No results'}
        empty={null}
        options={found}
        numbered
        onBack={() => setOnlyRuns(false)}
        onTake={onDone}
        hints={[
          { keys: 'Alt+1', label: 'Open the first one' },
          { keys: '⌫', label: 'Remove the filter' },
        ]}
      />
    </Stack>
  );
}

export default function SearchWindow(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Dialog title="Search" open={open} onOpenChange={setOpen} trigger={<Button>Search everywhere</Button>}>
      {/* The window removes its content when it closes, so the text is empty the next time. */}
      <Search onDone={() => setOpen(false)} />
    </Dialog>
  );
}
