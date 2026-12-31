import { Button, Card, Menu, MenuItem, Stack, TextArea } from '@nodaic/ui';
import { useRef, type ReactElement } from 'react';

export default function NoteActions(): ReactElement {
  const field = useRef<HTMLDivElement>(null);
  return (
    <Card ref={field}>
      <Stack gap="s" align="start">
        <TextArea aria-label="Note" defaultValue="The menu does not cover this text." />
        <Menu anchor={field} trigger={<Button variant="quiet">Add</Button>}>
          <MenuItem>The date</MenuItem>
          <MenuItem>My name</MenuItem>
        </Menu>
      </Stack>
    </Card>
  );
}
