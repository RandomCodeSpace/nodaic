import { ColorChoice, Stack, Tile } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const colors = [
  { value: 'blue', label: 'Blue', series: 1 },
  { value: 'orange', label: 'Orange', series: 2 },
  { value: 'green', label: 'Green', series: 3 },
  { value: 'brown', label: 'Brown', series: 4 },
  { value: 'cyan', label: 'Cyan', series: 5 },
  { value: 'pink', label: 'Pink', series: 6 },
] as const;

export default function ProjectColor(): ReactElement {
  const [color, setColor] = useState<(typeof colors)[number]['value']>('green');
  return (
    <Stack>
      <ColorChoice label="Color of the project" options={colors} value={color} onValueChange={setColor} />
      <Tile text="P" size="l" series={colors.find(({ value }) => value === color)?.series ?? 1} />
    </Stack>
  );
}
