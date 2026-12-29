import {
  MenuItem,
  MenuSeparator,
  MoreIcon,
  Row,
  RowList,
  SharedMenu,
  Stack,
  Text,
  useMenu,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const runs = [
  { id: '1482', name: 'Build the site', time: '2 min' },
  { id: '1481', name: 'Test the program', time: '14 min' },
  { id: '1480', name: 'Build the site', time: '3 min' },
];

export default function Runs(): ReactElement {
  const menu = useMenu();
  const [last, setLast] = useState('None');
  return (
    <Stack>
      <RowList label="Runs">
        {runs.map(({ id, name, time }) => (
          <Row
            key={id}
            {...menu.area(id)}
            detail={`Run ${id}`}
            end={time}
            onClick={() => setLast(`Open run ${id}`)}
            actions={[{ label: `Actions of run ${id}`, icon: <MoreIcon />, ...menu.button(id) }]}
          >
            {name}
          </Row>
        ))}
      </RowList>
      <SharedMenu menu={menu} align="end">
        {(id) => (
          <>
            <MenuItem onClick={() => setLast(`Run ${id} again`)}>Run again</MenuItem>
            <MenuSeparator />
            <MenuItem tone="danger" onClick={() => setLast(`Delete run ${id}`)}>
              Delete the run
            </MenuItem>
          </>
        )}
      </SharedMenu>
      <Text>Last action: {last}</Text>
    </Stack>
  );
}
