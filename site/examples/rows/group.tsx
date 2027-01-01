import {
  EditIcon,
  FolderIcon,
  IconButton,
  Menu,
  MenuItem,
  MoreIcon,
  Rows,
  Text,
  type RowSection,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';
import './rows.css';

export default function Trips(): ReactElement {
  const [open, setOpen] = useState('tent');
  const [asked, setAsked] = useState('');
  const menu = (
    <Menu
      trigger={
        <IconButton size="small" label="Camping trip: what you can do">
          <MoreIcon />
        </IconButton>
      }
    >
      <MenuItem icon={<EditIcon />} onClick={() => setAsked('You asked for a new name.')}>
        New name
      </MenuItem>
    </Menu>
  );
  const sections: RowSection[] = [
    { id: 'first', title: '', rows: [{ id: 'passport', title: 'Get a new passport', detail: 'office' }] },
    {
      id: 'camping',
      title: 'Camping trip',
      look: 'card',
      folds: true,
      icon: <FolderIcon />,
      count: '1 needs you',
      countTone: 'attention',
      action: menu,
      rows: [
        { id: 'tent', title: 'Repair the tent', point: { tone: 'success', label: 'Done' }, end: '2h' },
        {
          id: 'place',
          title: 'Book a place',
          strong: true,
          point: { tone: 'attention', label: 'Lake' },
          state: { tone: 'attention', label: 'Needs you', text: 'Which of the two weeks?' },
          end: '5m',
        },
      ],
    },
    { id: 'last', title: '', rows: [{ id: 'garden', title: 'Water the garden', detail: 'home' }] },
  ];
  return (
    <div className="example-rows">
      <Rows label="Plans" sections={sections} current={open} onOpen={setOpen} />
      <Text>{asked}</Text>
    </div>
  );
}
