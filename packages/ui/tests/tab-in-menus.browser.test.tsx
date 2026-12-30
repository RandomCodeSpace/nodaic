// Tab goes from field to field in a menu and in a popover. It does not close them, or a person loses the filter after its first
// field.
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Menu,
  MenuContent,
  MenuItem,
  Popover,
  Segmented,
  TextArea,
  TextInput,
} from '../src/index.ts';
import { movement, wait } from './popups.tsx';
import { setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  movement('0s');
  await page.viewport(1000, 700);
});

/** The names of what has the focus after each key. */
async function walk(key: string, count: number): Promise<(string | undefined)[]> {
  const names: (string | undefined)[] = [];
  for (let step = 0; step < count; step += 1) {
    await userEvent.keyboard(key);
    await wait(30);
    const now = document.activeElement;
    names.push(now?.getAttribute('aria-label') ?? now?.textContent?.trim());
  }
  return names;
}
const menu = (): Element | null => document.querySelector('[role=menu]');

const withFields = (
  <Menu trigger={<Button>Filter</Button>}>
    <MenuItem>Sort</MenuItem>
    <MenuContent label="Range">
      <TextInput aria-label="From" />
      <TextInput aria-label="To" />
    </MenuContent>
    <MenuItem>Copy</MenuItem>
  </Menu>
);

describe('a menu with fields', () => {
  test('Tab goes to each of its places, and stays in it', async () => {
    await render(withFields);
    await page.getByRole('button', { name: 'Filter' }).click();
    await page.getByRole('textbox', { name: 'From' }).fill('12');
    expect(await walk('{Tab}', 4)).toEqual(['To', 'Copy', 'Sort', 'From']);
    expect(await walk('{Shift>}{Tab}{/Shift}', 3)).toEqual(['Sort', 'Copy', 'To']);
    expect(document.querySelector<HTMLInputElement>('[aria-label="From"]')?.value).toBe('12');
    await userEvent.keyboard('{Escape}');
    await expect.poll(menu).toBeNull();
    await expect.element(page.getByRole('button', { name: 'Filter' })).toHaveFocus();
  });

  test('without a field, Tab closes it and goes on from its button', async () => {
    const size = ['Small', 'Large'].map((label) => ({ value: label, label }));
    await render(
      <>
        <Menu trigger={<Button>Open</Button>}>
          <MenuItem>Copy</MenuItem>
          <MenuContent label="Size">
            <Segmented aria-label="Size" defaultValue="Small" options={size} />
          </MenuContent>
        </Menu>
        <Button>Next</Button>
      </>,
    );
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.poll(menu).not.toBeNull();
    await userEvent.keyboard('{ArrowDown}{Tab}');
    await expect.poll(menu).toBeNull();
    await expect.element(page.getByRole('button', { name: 'Next' })).toHaveFocus();
  });
});

test('Tab goes from field to field in a popover, and what a person wrote stays', async () => {
  await render(
    <>
      <Popover title="Filter" trigger={<Button>Open</Button>}>
        <TextInput aria-label="From" />
        <TextArea aria-label="Note" />
        <Button>Use it</Button>
      </Popover>
      <Button>Behind</Button>
    </>,
  );
  await page.getByRole('button', { name: 'Open' }).click();
  await expect.element(page.getByRole('textbox', { name: 'From' })).toHaveFocus();
  await page.getByRole('textbox', { name: 'From' }).fill('12');
  expect(await walk('{Tab}', 2)).toEqual(['Note', 'Use it']);
  expect(await walk('{Tab}', 2)).toEqual(['From', 'Note']);
  expect(await walk('{Shift>}{Tab}{/Shift}', 3)).toEqual(['From', 'Use it', 'Note']);
  expect(document.querySelector<HTMLInputElement>('[aria-label="From"]')?.value).toBe('12');
  await userEvent.keyboard('{Escape}');
  await expect.element(page.getByRole('button', { name: 'Open' })).toHaveFocus();
});
