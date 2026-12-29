import { Button, Menu, MenuCheckboxItem, MenuSeparator, Stack, StopTrack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const speeds = [
  { value: 'slow', label: 'Slow, for a small network' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
] as const;

export default function Copies(): ReactElement {
  const [speed, setSpeed] = useState<(typeof speeds)[number]['value']>('normal');
  const [night, setNight] = useState(false);
  return (
    <Stack align="start">
      <Menu trigger={<Button>Copies</Button>}>
        <StopTrack label="Speed" options={speeds} value={speed} onValueChange={setSpeed} />
        <MenuSeparator />
        <MenuCheckboxItem mark="switch" checked={night} onCheckedChange={setNight}>
          Only at night
        </MenuCheckboxItem>
      </Menu>
    </Stack>
  );
}
