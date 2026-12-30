import {
  Button,
  Menu,
  MenuCheckboxItem,
  MenuRadioGroup,
  MenuSeparator,
  MenuSubmenu,
  MenuItem,
  StopTrack,
  type MenuRadioOption,
} from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const large: MenuRadioOption[] = [
  { value: 'atlas', label: 'Atlas 3', detail: 'For long and difficult work' },
  { value: 'atlas-2', label: 'Atlas 2', detail: 'The version before' },
  { value: 'pine', label: 'Pine', detail: 'Reads and writes code' },
];
const small: MenuRadioOption[] = [
  { value: 'wren', label: 'Wren', detail: 'Fast, for short questions' },
  { value: 'finch', label: 'Finch', detail: 'The smallest one' },
];
const effort = [
  { value: 'low', label: 'Low' },
  { value: 'medium', label: 'Medium' },
  { value: 'high', label: 'High' },
] as const;

export default function ModelMenu(): ReactElement {
  const [model, setModel] = useState('atlas');
  return (
    <Menu phone="sheet" title="Model" trigger={<Button>Select a model</Button>}>
      <MenuRadioGroup label="Large" options={large} value={model} onValueChange={setModel} />
      <MenuRadioGroup label="Small" options={small} value={model} onValueChange={setModel} />
      <MenuSeparator />
      <StopTrack names="title" label="Effort" options={effort} defaultValue="medium" />
      <MenuSeparator />
      <MenuCheckboxItem mark="switch" defaultChecked>
        Read the web
      </MenuCheckboxItem>
      <MenuCheckboxItem mark="switch" detail="It costs more">
        Work faster
      </MenuCheckboxItem>
      <MenuSubmenu label="Older models" detail="Two more">
        <MenuItem onClick={() => setModel('atlas-1')}>Atlas 1</MenuItem>
        <MenuItem onClick={() => setModel('oak')}>Oak</MenuItem>
      </MenuSubmenu>
    </Menu>
  );
}
