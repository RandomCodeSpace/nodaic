import { Reader, Row, RowList, Tag, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const notes = [
  { title: 'Release 12', author: 'Ada', text: 'The search is faster, and a run keeps its log for 90 days.' },
  { title: 'Release 11', author: 'Alan', text: 'You can start a run again with one press.' },
  { title: 'Release 10', author: 'Grace', text: 'A project can have more than one owner.' },
];

export default function Notes(): ReactElement {
  const [row, setRow] = useState<Element | null>(null);
  const [note, setNote] = useState(notes[0]);
  return (
    <>
      <RowList label="Notes">
        {notes.map((each) => (
          <Row
            key={each.title}
            detail={each.author}
            onClick={(event) => {
              setNote(each);
              setRow(event.currentTarget);
            }}
          >
            {each.title}
          </Row>
        ))}
      </RowList>
      <Reader
        anchor={row}
        open={row !== null}
        onOpenChange={() => setRow(null)}
        title={note?.title}
        aside={<Tag>{note?.author}</Tag>}
        hints={[{ keys: 'Esc', label: 'Close' }]}
      >
        <Text>{note?.text}</Text>
      </Reader>
    </>
  );
}
