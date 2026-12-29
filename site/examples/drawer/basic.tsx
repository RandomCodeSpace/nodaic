import { Button, Checkbox, DialogClose, Drawer, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function Filters(): ReactElement {
  return (
    <Stack align="start">
      <Drawer
        trigger={<Button>Filters</Button>}
        title="Filters"
        actions={<DialogClose variant="primary">Show the runs</DialogClose>}
      >
        <Checkbox defaultChecked>Passed</Checkbox>
        <Checkbox defaultChecked>Failed</Checkbox>
        <Checkbox>Stopped</Checkbox>
      </Drawer>
    </Stack>
  );
}
