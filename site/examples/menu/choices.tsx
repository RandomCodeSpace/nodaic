import { Button, Menu, MenuCheckboxItem, MenuRadioGroup, MenuSeparator, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const orders = [
  { value: 'new', label: 'Newest first', detail: 'The last run is at the top' },
  { value: 'old', label: 'Oldest first', detail: 'The first run is at the top' },
] as const;

export default function ViewMenus(): ReactElement {
  const [order, setOrder] = useState<(typeof orders)[number]['value']>('new');
  const [times, setTimes] = useState(true);
  const [sounds, setSounds] = useState(false);
  return (
    <Stack direction="row" gap="s">
      <Menu trigger={<Button>Order</Button>}>
        <MenuRadioGroup
          label="Sort by"
          closeOnChoice
          options={orders}
          value={order}
          onValueChange={setOrder}
        />
      </Menu>
      <Menu trigger={<Button>View</Button>}>
        <MenuCheckboxItem checked={times} onCheckedChange={setTimes}>
          Show the times
        </MenuCheckboxItem>
        <MenuSeparator />
        <MenuCheckboxItem mark="switch" checked={sounds} onCheckedChange={setSounds}>
          Sounds
        </MenuCheckboxItem>
      </Menu>
    </Stack>
  );
}
