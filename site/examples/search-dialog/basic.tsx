import { Button, Heading, Link, SearchDialog, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const pages = [
  { value: 'start', label: 'Start', group: 'Guides', text: 'Install the packages and make the first page.' },
  { value: 'looks', label: 'Looks', group: 'Guides', text: 'Change the look of the complete application.' },
  { value: 'button', label: 'Button', group: 'Components', text: 'Starts an action.' },
  { value: 'table', label: 'Table', group: 'Components', text: 'Shows rows with the same columns.' },
] as const;

export default function Search(): ReactElement {
  const [query, setQuery] = useState('');
  const [at, setAt] = useState<string | null>(null);
  const [last, setLast] = useState('You opened no page.');
  const found = pages.filter(({ label }) => label.toLowerCase().includes(query.trim().toLowerCase()));
  const page = pages.find(({ value }) => value === at);
  return (
    <Stack align="start">
      <SearchDialog
        trigger={<Button>Search the pages</Button>}
        label="Search the pages"
        query={query}
        onQueryChange={setQuery}
        options={found}
        onHighlight={setAt}
        onTake={(value) => setLast(`You opened: ${value}`)}
        onClosed={() => setQuery('')}
        title={`${String(found.length)} pages`}
        empty="No page has this name."
        preview={
          page ? (
            <>
              <Heading level={2}>{page.label}</Heading>
              <Text>{page.text}</Text>
            </>
          ) : (
            <Text tone="neutral">No page</Text>
          )
        }
        hints={[
          { keys: '↑ ↓', label: 'Move' },
          { keys: 'Enter', label: 'Open' },
        ]}
        foot={<Link href="#properties">See all properties</Link>}
      />
      <Text>{last}</Text>
    </Stack>
  );
}
