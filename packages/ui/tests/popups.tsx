// One of each part that opens above the page, for the tests of how it opens and closes.
import type { ReactElement } from 'react';
import { expect } from 'vitest';
import { userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Combobox,
  CommandPalette,
  ConfirmDialog,
  ContextMenu,
  Dialog,
  Drawer,
  HoverCard,
  Lightbox,
  Menu,
  MenuItem,
  Popover,
  Tour,
  type FinalFocusTarget,
  type OpenDetails,
} from '../src/index.ts';
import './setup.ts';

export type Change = (open: boolean, details: OpenDetails) => void;
export interface Own {
  onOpenChange?: Change;
  onClosed?: () => void;
  finalFocus?: FinalFocusTarget;
}

/** A place of the page that no part covers. */
export const corner = { x: 10, y: 690 };

export const options = [
  { value: 'main', label: 'main' },
  { value: 'next', label: 'next' },
];

/** Each part, with a trigger that has the name "Open". `root` finds the part. */
export const parts: Record<string, (own: Own) => ReactElement> = {
  Popover: (own) => (
    <Popover {...own} trigger={<Button>Open</Button>} title="Filter">
      <Button>Inside</Button>
    </Popover>
  ),
  Menu: (own) => (
    <Menu {...own} trigger={<Button>Open</Button>}>
      <MenuItem>Copy</MenuItem>
    </Menu>
  ),
  ContextMenu: (own) => (
    <ContextMenu {...own} trigger={<button type="button">Open</button>}>
      <MenuItem>Copy</MenuItem>
    </ContextMenu>
  ),
  Combobox: (own) => <Combobox {...own} aria-label="Open" options={options} />,
  Dialog: (own) => <Dialog {...own} trigger={<Button>Open</Button>} title="Rename" />,
  Drawer: (own) => <Drawer {...own} trigger={<Button>Open</Button>} title="Details" />,
  ConfirmDialog: (own) => (
    <ConfirmDialog
      {...own}
      trigger={<Button>Open</Button>}
      title="Stop?"
      confirmLabel="Stop"
      onConfirm={() => {}}
    />
  ),
  CommandPalette: (own) => (
    <CommandPalette
      {...own}
      label="Open"
      shortcut={false}
      options={[{ id: 'a', label: 'Copy', run: () => {} }]}
    />
  ),
  Lightbox: (own) => <Lightbox {...own} label="Open" images={[{ src: '/a.png', alt: 'A bridge' }]} />,
  Tour: (own) => (
    <Tour
      {...own}
      label="Open"
      steps={[
        { title: 'Files', description: 'Open a file.', target: () => document.querySelector('#after') },
      ]}
    />
  ),
  HoverCard: (own) => (
    <HoverCard {...own} href="#a" preview="Files and folders">
      Open
    </HoverCard>
  ),
};

export const names = Object.keys(parts);

export function popup(name: string): HTMLElement | null {
  const role =
    name === 'ConfirmDialog'
      ? '[role=alertdialog]'
      : /Menu/.test(name)
        ? '[role=menu]'
        : name === 'Combobox'
          ? '.nd-combobox-popup'
          : name === 'HoverCard'
            ? '.nd-hover-card'
            : '[role=dialog]';
  return document.querySelector(role);
}

export async function mount(name: string, own: Own): Promise<void> {
  const part = parts[name];
  if (!part) throw new Error(name);
  await render(
    <>
      <div className="place">{part(own)}</div>
      <p id="after">Text</p>
    </>,
  );
}

export function trigger(): HTMLElement {
  const element = document.querySelector<HTMLElement>('.place button, .place input, .place a');
  if (!element) throw new Error('no trigger');
  return element;
}

/** What opens the part. A `HoverCard` opens with the mouse. */
export async function press(name: string): Promise<void> {
  if (name === 'HoverCard') {
    await userEvent.hover(document.documentElement, { position: corner });
    await userEvent.hover(trigger());
  } else await userEvent.click(trigger(), { button: name === 'ContextMenu' ? 'right' : 'left' });
}

export async function open(name: string): Promise<void> {
  await press(name);
  await expect.poll(() => popup(name)).not.toBeNull();
  // The part listens for the end only after it is in view.
  await settle(name);
}

export async function settle(name: string): Promise<void> {
  await expect.poll(() => popup(name)?.closest('[data-starting-style]') ?? null).toBeNull();
  await Promise.allSettled(document.getAnimations().map((animation) => animation.finished));
  if (/Dialog|Drawer|Popover|Menu|Palette|Lightbox|Tour/.test(name))
    await expect.poll(() => popup(name)?.contains(document.activeElement)).toBe(true);
}

export async function gone(name: string): Promise<void> {
  await expect.poll(() => popup(name)).toBeNull();
}

/** The time of all animations. */
export function movement(milliseconds: string): void {
  document.documentElement.style.setProperty('--nd-fast', milliseconds);
}

export function wait(milliseconds: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, milliseconds);
  });
}
