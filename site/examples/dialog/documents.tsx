import {
  Button,
  CopyIcon,
  Dialog,
  MenuItem,
  MoreIcon,
  Row,
  RowList,
  SearchInput,
  SharedMenu,
  Stack,
  useMenu,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const all = [
  'Release notes',
  'Report of March',
  'List of servers',
  'Plan for the summer',
  'Notes of the team',
];

export default function Documents(): ReactElement {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const menu = useMenu();
  const found = all.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Stack align="start">
      <Dialog
        trigger={<Button>All documents</Button>}
        open={open}
        onOpenChange={setOpen}
        onClosed={() => setQuery('')}
        aria-label="All documents"
        search={
          <SearchInput
            label="Search in all documents"
            placeholder="Search in all documents"
            value={query}
            onChange={(event) => setQuery(event.currentTarget.value)}
          />
        }
      >
        <RowList label="Documents">
          {found.map((name) => (
            <Row
              key={name}
              onClick={() => setOpen(false)}
              actions={[
                { label: 'Copy', icon: <CopyIcon />, onClick: () => undefined },
                { label: `More for ${name}`, icon: <MoreIcon />, ...menu.button(name) },
              ]}
            >
              {name}
            </Row>
          ))}
        </RowList>
        <SharedMenu menu={menu}>
          {(name) => <MenuItem onClick={() => undefined}>Rename “{name}”</MenuItem>}
        </SharedMenu>
      </Dialog>
    </Stack>
  );
}
