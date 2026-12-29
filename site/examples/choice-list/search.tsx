import { ChoiceList, Highlight, SearchInput, Stack, Text } from '@nodaic/ui';
import { useRef, useState, type ReactElement } from 'react';

const notes = [
  { id: 'plan', title: 'Plan for the spring', text: 'We move the servers in March, and test in April.' },
  { id: 'costs', title: 'Costs of the servers', text: 'Three machines, and one for the tests.' },
  { id: 'team', title: 'New people in the team', text: 'Two persons start in April.' },
];

export default function NoteSearch(): ReactElement {
  const field = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState('None');
  const wanted = query.trim().toLowerCase();
  const found = wanted
    ? notes.filter((note) => `${note.title} ${note.text}`.toLowerCase().includes(wanted))
    : [];
  return (
    <Stack>
      <SearchInput
        ref={field}
        label="Search in the notes"
        placeholder="Search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
      />
      <ChoiceList
        field={field}
        label="Notes"
        title={
          wanted
            ? `${String(found.length)} of ${String(notes.length)} notes`
            : 'Type a word, for example April.'
        }
        empty={null}
        onClear={() => setQuery('')}
        onTake={setOpen}
        options={found.map(({ id, title, text }) => ({
          value: id,
          label: title,
          content: (
            <>
              <Highlight query={wanted}>{title}</Highlight>
              <Text size="s" tone="neutral">
                <Highlight query={wanted}>{text}</Highlight>
              </Text>
            </>
          ),
        }))}
      />
      <Text>Open note: {open}</Text>
    </Stack>
  );
}
