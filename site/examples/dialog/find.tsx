import { Button, Dialog, Row, RowList, SearchInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files = Array.from({ length: 60 }, (_, at) => `report-${String(at + 1)}.pdf`);

export default function Find(): ReactElement {
  const [text, setText] = useState('');
  return (
    <Dialog
      trigger={<Button>Choose a file</Button>}
      title="Choose a file"
      before={
        <SearchInput label="Find a file" value={text} onChange={(event) => setText(event.target.value)} />
      }
    >
      <RowList label="Files">
        {files
          .filter((file) => file.includes(text))
          .map((file) => (
            <Row key={file} onClick={() => setText(file)}>
              {file}
            </Row>
          ))}
      </RowList>
    </Dialog>
  );
}
