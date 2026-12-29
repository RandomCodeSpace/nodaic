import {
  Button,
  Menu,
  MenuContent,
  MenuFoot,
  MenuItem,
  MenuRadioGroup,
  Segmented,
  StopTrack,
} from '@nodaic/ui';
import type { ReactElement } from 'react';

const printers = Array.from({ length: 24 }, (_, at) => ({
  value: String(at + 1),
  label: `Printer ${String(at + 1)}`,
  detail: `Floor ${String((at % 4) + 1)}`,
}));

export default function Print(): ReactElement {
  return (
    <Menu trigger={<Button>Printer</Button>}>
      <MenuRadioGroup label="Printer" defaultValue="2" options={printers} />
      <MenuFoot>
        <StopTrack
          label="Quality"
          ends={['Faster', 'Better']}
          options={[
            { value: 'draft', label: 'Draft' },
            { value: 'normal', label: 'Normal' },
            { value: 'photo', label: 'Photo' },
          ]}
        />
        <MenuContent label="Paper" labelPlace="beside">
          <Segmented
            aria-label="Paper"
            defaultValue="a4"
            options={[
              { value: 'a4', label: 'A4' },
              { value: 'a3', label: 'A3' },
            ]}
          />
        </MenuContent>
        <MenuItem href="/nodaic/pictures/runs.svg" download>
          Download the test page
        </MenuItem>
      </MenuFoot>
    </Menu>
  );
}
