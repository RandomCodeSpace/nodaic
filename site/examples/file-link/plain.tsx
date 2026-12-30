import { FileLink, Row, RowList, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files = ['src/total.ts', 'src/components/invoice-table.test.tsx'];

export default function Names(): ReactElement {
  const [last, setLast] = useState('None');
  return (
    <Stack>
      <RowList label="Files">
        {files.map((path) => (
          <Row key={path} onClick={() => setLast(path)}>
            <FileLink path={path} plain />
          </Row>
        ))}
      </RowList>
      <Text>Last file: {last}</Text>
    </Stack>
  );
}
