import { Button, Dialog, Stack, Text } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Terms(): ReactElement {
  return (
    <Stack align="start">
      <Dialog trigger={<Button>Show the changes</Button>} title="Changes in this release" size="small">
        <Stack>
          {Array.from({ length: 20 }, (_, index) => (
            <Text key={index}>Change {index + 1}: the build keeps the last good result.</Text>
          ))}
        </Stack>
      </Dialog>
    </Stack>
  );
}
