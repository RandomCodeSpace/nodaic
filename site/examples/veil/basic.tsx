import { Button, Row, RowList, Stack, Veil } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const pages = [
  ['Build the site', 'Test the program', 'Publish the package'],
  ['Clean the disk', 'Copy the files', 'Send the report'],
];

export default function Runs(): ReactElement {
  const [page, setPage] = useState(0);
  const [loading, setLoading] = useState(false);
  const load = (): void => {
    setLoading(true);
    // Your application asks its server here.
    setTimeout(() => {
      setPage(1 - page);
      setLoading(false);
    }, 2000);
  };
  return (
    <Stack>
      <Veil loading={loading} label="Loading the runs">
        <RowList label="Runs">
          {pages[page]?.map((name) => (
            <Row key={name} onClick={load}>
              {name}
            </Row>
          ))}
        </RowList>
      </Veil>
      <div>
        <Button disabled={loading} onClick={load}>
          Load the other runs
        </Button>
      </div>
    </Stack>
  );
}
