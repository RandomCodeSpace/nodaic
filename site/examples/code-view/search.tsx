import { Button, CodeView, SearchInput, Stack, Text, type CodeMark } from '@nodaic/ui';
import { useMemo, useState, type ReactElement } from 'react';
import './height.css';

const lines = Array.from({ length: 300 }, (_, at) =>
  at % 9 === 4 ? `  store.save(user${String(at)});` : `  step(${String(at)});`,
);

function find(query: string): CodeMark[] {
  if (query === '') return [];
  return lines.flatMap((text, at) => {
    const from = text.indexOf(query);
    return from === -1 ? [] : [{ line: at + 1, from, to: from + query.length }];
  });
}

export default function Search(): ReactElement {
  const [query, setQuery] = useState('store');
  const [current, setCurrent] = useState(0);
  const marks = useMemo(() => find(query), [query]);
  const go = (by: number): void => setCurrent((current + by + marks.length) % marks.length);
  return (
    <Stack>
      <Stack direction="row" align="center" wrap>
        <SearchInput
          label="Find in the file"
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setCurrent(0);
          }}
        />
        <Stack direction="row" align="center" gap="s">
          <Button disabled={marks.length === 0} onClick={() => go(-1)}>
            Previous
          </Button>
          <Button disabled={marks.length === 0} onClick={() => go(1)}>
            Next
          </Button>
          <Text>{marks.length === 0 ? 'No match' : `${String(current + 1)} of ${String(marks.length)}`}</Text>
        </Stack>
      </Stack>
      <CodeView
        label="src/steps.ts"
        className="code-view-example"
        code={lines}
        marks={marks}
        currentMark={current}
      />
    </Stack>
  );
}
