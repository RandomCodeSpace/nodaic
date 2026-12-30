import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ConfirmDialog,
  Dialog,
  Drawer,
  Menu,
  MenuItem,
  MenuSubmenu,
  Reader,
  StopTrack,
} from '../src/index.ts';
import { movement } from './popups.tsx';
import './rooms.css';
import { setLook } from './setup.ts';

const nothing = (): void => undefined;
const levels = [
  { value: 'low', label: 'Low' },
  { value: 'high', label: 'High' },
] as const;
const classes = ['test-narrow', 'test-narrow-strong', 'test-wide-strong', 'test-layer-strong'];

function Models({ width }: { width: string }): ReactElement {
  return (
    <Menu className={width} phone="sheet" title="Model" trigger={<Button>Model</Button>}>
      <MenuItem>First</MenuItem>
      <StopTrack label="Effort" options={levels} defaultValue="low" />
      <MenuSubmenu className={width} label="Older">
        <MenuItem>Second</MenuItem>
      </MenuSubmenu>
    </Menu>
  );
}

const windows: Record<string, (width: string) => ReactElement> = {
  Dialog: (width) => (
    <Dialog defaultOpen title="Name" className={width}>
      Text
    </Dialog>
  ),
  'Dialog as wide as its content': (width) => (
    <Dialog defaultOpen title="Name" size="content" className={width}>
      Text
    </Dialog>
  ),
  Drawer: (width) => (
    <Drawer defaultOpen title="Name" className={width}>
      Text
    </Drawer>
  ),
  Reader: (width) => (
    <Reader open onOpenChange={nothing} anchor={null} title="Name" className={width}>
      Text
    </Reader>
  ),
  ConfirmDialog: (width) => (
    <ConfirmDialog
      open
      onOpenChange={nothing}
      title="Remove it?"
      confirmLabel="Remove"
      onConfirm={nothing}
      className={width}
    />
  ),
};

const box = (selector: string): DOMRect => {
  const element = [...document.querySelectorAll(selector)].at(-1);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};
const sides = (selector: string): number[] => [box(selector).left, box(selector).right];

beforeEach(async () => {
  setLook('paper', 'light');
  movement('0s');
  await page.viewport(390, 700);
  const real = window.matchMedia.bind(window);
  vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
    real(query.replace(' and (pointer: coarse)', '')),
  );
});
afterEach(() => {
  vi.restoreAllMocks();
  movement('');
});

describe.each(classes)('with the class %s', (width) => {
  test('the menu fills its sheet, and so do its parts and a submenu', async () => {
    await render(<Models width={width} />);
    await page.getByRole('button', { name: 'Model' }).click();
    await expect.element(page.getByRole('menuitem', { name: 'First' })).toBeVisible();
    expect(sides('.nd-menu-sheet')).toEqual([0, 390]);
    // The sheet has an edge of 1 px.
    expect(sides('.nd-menu')).toEqual([1, 389]);
    const [left = 0, right = 0] = sides('.nd-menu-item');
    expect(left).toBeLessThan(20);
    expect(right).toBeCloseTo(390 - left, 0);
    await page.getByRole('menuitem', { name: 'Older' }).click();
    await expect.element(page.getByRole('menuitem', { name: 'Second' })).toBeVisible();
    expect(sides('.nd-menu-page .nd-menu')).toEqual([1, 389]);
  });

  test.each(Object.entries(windows))('%s goes from side to side', async (_, draw) => {
    await render(draw(width));
    await expect.poll(() => document.querySelector('.nd-modal')).not.toBeNull();
    expect(sides('.nd-modal')).toEqual([0, 390]);
  });
});

test('on a computer, the class still gives the width', async () => {
  await page.viewport(1000, 700);
  const { unmount } = await render(<Models width="test-narrow" />);
  await page.getByRole('button', { name: 'Model' }).click();
  await expect.element(page.getByRole('menu')).toBeVisible();
  expect(box('.nd-menu').width).toBe(256);
  await unmount();
  for (const draw of [windows['Dialog'], windows['Drawer']]) {
    const screen = await render(draw?.('test-narrow') ?? <></>);
    await expect.poll(() => document.querySelector('.nd-modal')).not.toBeNull();
    expect(box('.nd-modal').width).toBe(256);
    await screen.unmount();
  }
});
