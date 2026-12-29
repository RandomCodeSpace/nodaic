import { FileIcon, Row, RowList, Spinner } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function Reports(): ReactElement {
  const [open, setOpen] = useState(true);
  const [page, setPage] = useState('Budget');
  return (
    <RowList label="Reports">
      <Row
        mark={<Spinner tone="info" label="Is written now" />}
        detail="Ada, Grace, Alan"
        more={{ text: '+3', label: '+3 people', hint: 'Edsger, Barbara, Donald' }}
        end="14:02"
        chosen={page === 'Budget'}
        onClick={() => setPage('Budget')}
        expanded={open}
        onExpandedChange={setOpen}
        foldLabel="The parts of the budget"
        foldPlace="end"
      >
        Budget for the next year
      </Row>
      {open
        ? ['Costs', 'Income'].map((name) => (
            <Row
              key={name}
              level={1}
              mark={<FileIcon />}
              chosen={page === name}
              onClick={() => setPage(name)}
            >
              {name}
            </Row>
          ))
        : null}
      <Row
        mark={<FileIcon />}
        detail="Waits for a signature"
        end="Mon"
        detailEnd="Draft"
        chosen={page === 'Contract'}
        onClick={() => setPage('Contract')}
      >
        Contract with the printer
      </Row>
    </RowList>
  );
}
