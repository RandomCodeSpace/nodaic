// The direction comes from the attribute `dir`, so no part makes the browser calculate a style for it.
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Dialog, Menu, MenuItem, Popover, Toolbar, Tooltip } from '../src/index.ts';
import { directionOf } from '../src/components/direction.ts';
import { setLook } from './setup.ts';
import './rooms.css';

const directionAt = (name: string): string => directionOf(page.getByTestId(name).element());

test('the nearest `dir` counts, and with `auto` the text decides', async () => {
  await render(
    <section dir="rtl">
      <p data-testid="far">Text</p>
      <div dir="LTR">
        <p data-testid="near">Text</p>
      </div>
      <div dir="auto" data-testid="hebrew">
        שלום
      </div>
      <div dir="auto" data-testid="english">
        Text
      </div>
    </section>,
  );
  expect(['far', 'near', 'hebrew', 'english'].map(directionAt)).toEqual(['rtl', 'ltr', 'rtl', 'ltr']);
  expect(directionOf(document.body)).toBe('ltr');
});

test('parts that open above the page read no style when they come', async () => {
  const read = vi.spyOn(window, 'getComputedStyle');
  await render(
    <>
      <Dialog trigger={<Button>Dialog</Button>} title="Rename">
        Text
      </Dialog>
      <Popover trigger={<Button>Popover</Button>} title="Filter">
        Text
      </Popover>
      <Menu trigger={<Button>Menu</Button>}>
        <MenuItem onClick={() => undefined}>Copy</MenuItem>
      </Menu>
      <Tooltip text="Again">
        <Button>Tooltip</Button>
      </Tooltip>
    </>,
  );
  expect(read).not.toHaveBeenCalled();
  read.mockRestore();
});

test('a menu and a tooltip have the direction of their control', async () => {
  setLook('paper', 'light');
  const screen = await render(
    <div dir="rtl" className="test-room">
      <Menu trigger={<Button>Menu</Button>}>
        <MenuItem onClick={() => undefined}>Copy</MenuItem>
      </Menu>
      <Tooltip text="Again">
        <Button>Tooltip</Button>
      </Tooltip>
      <Toolbar label="Tools" options={[{ label: 'Bold', onClick: () => undefined }]} />
    </div>,
  );
  await screen.getByRole('button', { name: 'Menu' }).click();
  const menu = page.getByRole('menu').element();
  expect(getComputedStyle(menu).direction).toBe('rtl');
  // It starts at the right edge of its button.
  const button = screen.getByRole('button', { name: 'Menu' }).element().getBoundingClientRect();
  expect(Math.abs(menu.getBoundingClientRect().right - button.right)).toBeLessThan(2);
  await userEvent.keyboard('{Escape}');
  await screen.getByRole('button', { name: 'Tooltip' }).hover();
  await expect.element(page.getByRole('tooltip')).toBeVisible();
  expect(getComputedStyle(page.getByRole('tooltip').element()).direction).toBe('rtl');
});
