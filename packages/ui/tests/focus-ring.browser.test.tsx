import { useRef, useState, type ReactElement } from 'react';
import { expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ContextMenu,
  Dialog,
  Menu,
  MenuItem,
  Popover,
  StopTrack,
  MenuSubmenu,
  TextArea,
} from '../src/index.ts';

/** What has the focus, and if the browser marks it for a person with a keyboard. */
async function expectFocus(name: string, line = false): Promise<void> {
  await expect
    .poll(() => {
      const { activeElement: at } = document;
      const own = at?.getAttribute('role') === 'menu' ? 'the menu' : at?.getAttribute('aria-label');
      return [own ?? at?.textContent, at?.matches(':focus-visible')];
    })
    .toEqual([name, line]);
}

/** A text field has the focus and its line, as in an application for messages. */
function Story(): ReactElement {
  const [panel, setPanel] = useState(false);
  const close = useRef<HTMLButtonElement>(null);
  return (
    <>
      <TextArea aria-label="Message" />
      <Menu trigger={<Button>Menu</Button>}>
        <MenuItem
          onClick={() => {
            setPanel(true);
            setTimeout(() => close.current?.focus());
          }}
        >
          Panel
        </MenuItem>
        <MenuItem onClick={() => {}}>Other</MenuItem>
        <MenuSubmenu label="More">
          <MenuItem onClick={() => {}}>Inner</MenuItem>
        </MenuSubmenu>
      </Menu>
      <Menu trigger={<Button>Track</Button>}>
        <StopTrack
          label="Effort"
          defaultValue="b"
          options={[
            { value: 'a', label: 'Low' },
            { value: 'b', label: 'High' },
          ]}
        />
      </Menu>
      <Popover title="About" trigger={<Button>Popover</Button>}>
        <Button>In it</Button>
      </Popover>
      <Dialog title="Sure" trigger={<Button>Dialog</Button>}>
        <Button>In it</Button>
      </Dialog>
      <ContextMenu trigger={<p>Area</p>}>
        <MenuItem>Item</MenuItem>
      </ContextMenu>
      {panel ? (
        <button type="button" ref={close}>
          Close
        </button>
      ) : null}
    </>
  );
}

const button = (name: string): ReturnType<typeof page.getByRole> =>
  page.getByRole('button', { name, exact: true });
const item = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('menuitem', { name });

/** A letter in a text and then a press of the mouse, as a person does it all the time. */
async function typeAndPress(name: string): Promise<void> {
  await page.getByRole('textbox').click();
  await userEvent.keyboard('a');
  await expectFocus('Message', true);
  await button(name).click();
}

test('the mouse moves through a menu without the line for the keyboard', async () => {
  await render(<Story />);
  await typeAndPress('Menu');
  await expectFocus('the menu');
  await userEvent.hover(item('Other'));
  await expectFocus('Other');
  await userEvent.hover(item('More'));
  await userEvent.hover(item('Inner'));
  await expectFocus('Inner');
  await userEvent.hover(item('Other'));
  await item('Other').click();
  await expectFocus('Menu');
});

test('a part that opens from an item, and gives the focus to its button, does not show it', async () => {
  await render(<Story />);
  await typeAndPress('Menu');
  await item('Panel').click();
  await expectFocus('Close');
});

test.each([
  ['Track', 'High'],
  ['Popover', 'In it'],
  ['Dialog', 'In it'],
])('%s does not show it after a press', async (name, first) => {
  await render(<Story />);
  await typeAndPress(name);
  await expectFocus(first);
});

test('a context menu shows it only after a key', async () => {
  await render(<Story />);
  await page.getByRole('textbox').click();
  await userEvent.keyboard('a');
  await page.getByText('Area').click({ button: 'right' });
  await expectFocus('the menu');
  await userEvent.keyboard('{ArrowDown}');
  await expectFocus('Item', true);
});

test('a menu that a key opens shows it', async () => {
  await render(<Story />);
  await page.getByRole('textbox').click();
  document.querySelector<HTMLElement>('button')?.focus();
  await userEvent.keyboard('{ArrowDown}');
  await expectFocus('Panel', true);
});
