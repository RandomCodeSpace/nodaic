import { Button, Menu, MenuCheckboxItem, MenuRadioGroup, MenuSeparator, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

export default function ViewMenu(): ReactElement {
  return (
    <Stack align="start">
      <Menu trigger={<Button>View</Button>}>
        <MenuCheckboxItem defaultChecked>Show the times</MenuCheckboxItem>
        <MenuSeparator />
        <MenuRadioGroup
          label="Sort by"
          defaultValue="new"
          options={[
            { value: 'new', label: 'Newest first' },
            { value: 'old', label: 'Oldest first' },
          ]}
        />
      </Menu>
    </Stack>
  );
}
