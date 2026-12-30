import { Button, FileLink, Stack, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const files = [
  { path: 'src/total.ts', isThere: true },
  { path: 'src/old-total.ts', isThere: false },
];

export default function Check(): ReactElement {
  const [checked, setChecked] = useState(false);
  const [total, old] = files.map(({ path, isThere }) => {
    if (!checked) return <FileLink key={path} path={path} href="#total" waiting />;
    return isThere ? (
      <FileLink key={path} path={path} href="#total" />
    ) : (
      <FileLink key={path} path={path} missing />
    );
  });
  return (
    <Stack>
      <Text>
        The fault is in {total}, in the first function. It came from {old}, which has the same words.
      </Text>
      <div>
        <Button onClick={() => setChecked(!checked)}>
          {checked ? 'Forget the check' : 'Check the files'}
        </Button>
      </div>
    </Stack>
  );
}
