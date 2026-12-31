import { Rows, SearchInput, type RowItem } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

const pages: RowItem[] = [
  { id: 'start', title: 'Start here', detail: 'Install the tool and make a page' },
  { id: 'pages', title: 'Pages', detail: 'Write a page with an example' },
  { id: 'colors', title: 'Colors', detail: 'Each color has a meaning' },
];

export default function Search(): ReactElement {
  const [words, setWords] = useState('page');
  const wanted = words.trim().toLowerCase();
  return (
    <div className="example-rows">
      <SearchInput
        label="Search the pages"
        value={words}
        onChange={(event) => setWords(event.target.value)}
      />
      <Rows
        label="Pages"
        fits
        rows={pages.filter(({ title, detail }) => `${title} ${detail ?? ''}`.toLowerCase().includes(wanted))}
        marks={[words]}
        empty="Nothing found."
      />
    </div>
  );
}
