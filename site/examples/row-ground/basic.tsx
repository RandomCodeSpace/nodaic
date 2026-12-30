import { IconButton, Menu, MenuItem, MoreIcon, RowGround, RowPress, Switch, Text } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './basic.css';

const keys = [
  { name: 'Build server', used: '2 min ago' },
  { name: 'Laptop', used: 'Yesterday' },
  { name: 'Old phone', used: '3 May' },
];

export default function Keys(): ReactElement {
  const [open, setOpen] = useState('Laptop');
  return (
    <ul className="keys">
      {keys.map(({ name, used }) => (
        <RowGround as="li" key={name} className="key" chosen={name === open}>
          <RowPress onClick={() => setOpen(name)}>{name}</RowPress>
          <Text tone="neutral">{used}</Text>
          <Switch aria-label={`${name} can sign in`} defaultChecked={name !== 'Old phone'} />
          <Menu
            trigger={
              <IconButton label={`More for ${name}`} tone="neutral">
                <MoreIcon />
              </IconButton>
            }
          >
            <MenuItem onClick={() => undefined}>Rename</MenuItem>
            <MenuItem tone="danger" onClick={() => undefined}>
              Delete
            </MenuItem>
          </Menu>
        </RowGround>
      ))}
    </ul>
  );
}
