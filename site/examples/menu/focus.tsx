import { Button, Menu, MenuItem, Stack, Text, TextInput } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function RenameMenu(): ReactElement {
  const [name, setName] = useState('Report');
  const [open, setOpen] = useState(false);
  return (
    <Stack direction="row" gap="s">
      <Menu trigger={<Button>Actions</Button>}>
        <MenuItem movesFocus onClick={() => setOpen(true)}>
          Rename
        </MenuItem>
      </Menu>
      {open ? (
        <TextInput
          aria-label="Name"
          ref={(field) => field?.focus()}
          value={name}
          onChange={(event) => setName(event.target.value)}
          onBlur={() => setOpen(false)}
        />
      ) : (
        <Text>{name}</Text>
      )}
    </Stack>
  );
}
