import { Button, FileLink, Row, RowList, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files = ['src/total.ts', 'src/components/invoice-table.test.tsx'];

export default function Names(): ReactElement {
  const [checked, setChecked] = useState(false);
  const [last, setLast] = useState('None');
  return (
    <Stack>
      <Text>
        The fault is in{' '}
        {checked ? <FileLink path="src/total.ts" href="#total" /> : <FileLink path="src/total.ts" plain />},
        in the first function.
      </Text>
      <div>
        <Button onClick={() => setChecked(!checked)}>
          {checked ? 'Forget the check' : 'Check the file'}
        </Button>
      </div>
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
