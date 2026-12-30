import { Avatar, IconButton, Popover, Row, RowList, SearchIcon, Stack } from '@nodaic/ui';
import type { ReactElement } from 'react';

const rooms = ['Design', 'Release', 'Support'];

export default function Rail(): ReactElement {
  return (
    <Stack align="start" gap="s">
      <IconButton label="Search">
        <SearchIcon />
      </IconButton>
      <Popover
        openOnHover
        side="right"
        title="Rooms"
        trigger={
          <IconButton label="Rooms">
            <Avatar name="Rooms" size="s" />
          </IconButton>
        }
      >
        <RowList label="Rooms">
          {rooms.map((room) => (
            <Row key={room} onClick={() => undefined}>
              {room}
            </Row>
          ))}
        </RowList>
      </Popover>
    </Stack>
  );
}
