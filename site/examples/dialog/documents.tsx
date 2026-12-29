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
import { useRef, useState, type ReactElement } from 'react';
import './plain.css';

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
  const field = useRef<HTMLInputElement>(null);
  const menu = useMenu();
  const found = all.filter((name) => name.toLowerCase().includes(query.trim().toLowerCase()));
  return (
    <Stack align="start">
      <Dialog
        trigger={<Button>All documents</Button>}
        open={open}
        onOpenChange={setOpen}
        onClosed={() => setQuery('')}
        header={false}
        aria-label="All documents"
        initialFocus={field}
      >
        {(close) => (
          <>
            <Stack direction="row" align="center" gap="s" padding="s">
              <SearchInput
                ref={field}
                label="Search in all documents"
                className="example-search"
                value={query}
                onChange={(event) => setQuery(event.currentTarget.value)}
              />
              {close}
            </Stack>
            <Stack padding="s" className="example-documents">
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
            </Stack>
            <SharedMenu menu={menu}>
              {(name) => <MenuItem onClick={() => undefined}>Rename “{name}”</MenuItem>}
            </SharedMenu>
          </>
        )}
      </Dialog>
    </Stack>
  );
}
