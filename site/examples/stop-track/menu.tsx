import { Button, Menu, MenuCheckboxItem, MenuSeparator, Stack, StopTrack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const speeds = [
  { value: 'slow', label: 'Slow' },
  { value: 'normal', label: 'Normal' },
  { value: 'fast', label: 'Fast' },
] as const;

export default function Copies(): ReactElement {
  const [speed, setSpeed] = useState<(typeof speeds)[number]['value']>('normal');
  const [night, setNight] = useState(false);
  return (
    <Stack align="start">
      <Menu trigger={<Button>Copies</Button>}>
        <StopTrack
          label="Speed"
          names="title"
          options={speeds}
          value={speed}
          onValueChange={setSpeed}
          action={speed === 'normal' ? undefined : { label: 'Default', onClick: () => setSpeed('normal') }}
        />
        <MenuSeparator />
        <MenuCheckboxItem mark="switch" checked={night} onCheckedChange={setNight}>
          Only at night
        </MenuCheckboxItem>
      </Menu>
    </Stack>
  );
}
