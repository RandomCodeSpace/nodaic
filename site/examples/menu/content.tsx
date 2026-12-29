import { Button, Menu, MenuContent, MenuItem, MenuSeparator, Segmented, Slider, Stack } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

export default function TextMenu(): ReactElement {
  const [font, setFont] = useState<'normal' | 'wide'>('normal');
  const [zoom, setZoom] = useState(100);
  return (
    <Stack align="start">
      <Menu trigger={<Button>Text</Button>}>
        <MenuContent label="Letters">
          <Segmented
            aria-label="Letters"
            wide
            value={font}
            onValueChange={setFont}
            options={[
              { value: 'normal', label: 'Normal' },
              { value: 'wide', label: 'Wide' },
            ]}
          />
        </MenuContent>
        <MenuContent label="Zoom">
          <Slider
            aria-label="Zoom"
            min={50}
            max={150}
            step={25}
            marks={[{ value: 50 }, { value: 75 }, { value: 100 }, { value: 125 }, { value: 150 }]}
            showValue
            valueText={(value) => `${String(value)} %`}
            value={zoom}
            onValueChange={setZoom}
          />
        </MenuContent>
        <MenuSeparator />
        <MenuItem
          onClick={() => {
            setFont('normal');
            setZoom(100);
          }}
        >
          Use the normal values
        </MenuItem>
      </Menu>
    </Stack>
  );
}
