import { Composer } from '@nodaic/chat';
import { Button, Menu, MenuCheckboxItem, MenuItem, Text, ToggleButton } from '@nodaic/ui';
import { useState, type ReactElement } from 'react';

const names = { web: 'Search the web', long: 'Think longer', picture: 'Make a picture' };

export default function Tools(): ReactElement {
  const [on, setOn] = useState({ web: true, long: false, picture: false });
  return (
    <Composer
      label="Task"
      placeholder="Describe the task"
      onSend={() => undefined}
      start={
        <Menu
          trigger={
            <Button variant="quiet">
              <Text as="span" lines={1}>
                The large model
              </Text>
            </Button>
          }
        >
          <MenuItem>The large model</MenuItem>
          <MenuItem>The fast model</MenuItem>
        </Menu>
      }
      tools={(['web', 'long', 'picture'] as const).map((id) => {
        const change = (next: boolean): void => setOn({ ...on, [id]: next });
        return {
          id,
          button: (
            <ToggleButton pressed={on[id]} onPressedChange={change}>
              {names[id]}
            </ToggleButton>
          ),
          item: (
            <MenuCheckboxItem checked={on[id]} onCheckedChange={change}>
              {names[id]}
            </MenuCheckboxItem>
          ),
        };
      })}
    />
  );
}
