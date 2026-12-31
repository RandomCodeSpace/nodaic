// A part that is hidden for a time and shows again, as in `Activity` of React: an application keeps its last pages this way.
import * as React from 'react';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render, type RenderResult } from 'vitest-browser-react';
import {
  Button,
  ChoiceMenu,
  Dialog,
  Menu,
  MenuItem,
  Popover,
  Rows,
  TextInput,
  Workspace,
  type RowItem,
} from '../src/index.ts';
import './rows.css';
import { setLook } from './setup.ts';

const { Activity }: Partial<typeof React> = { ...React };
const nothing = (): void => undefined;
const pictures = async (count: number): Promise<void> => {
  for (let at = 0; at < count; at += 1) await new Promise(requestAnimationFrame);
};

function Kept({ hidden = false, children }: { hidden?: boolean; children: ReactNode }): ReactElement {
  if (!Activity) throw new Error('No Activity');
  return (
    <StrictMode>
      <Activity mode={hidden ? 'hidden' : 'visible'}>{children}</Activity>
      <button type="button">Beside</button>
    </StrictMode>
  );
}
const away = async (screen: RenderResult, part: ReactElement): Promise<void> => {
  await screen.rerender(<Kept hidden>{part}</Kept>);
  await pictures(3);
};
const back = async (screen: RenderResult, part: ReactElement): Promise<void> => {
  await screen.rerender(<Kept>{part}</Kept>);
  await pictures(3);
};
const popups = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('[data-nd-popup]')]
    .filter((popup) => popup.checkVisibility())
    .map((popup) => popup.dataset['ndPopup'] ?? '');

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1300, 700);
});
afterEach(() => vi.restoreAllMocks());

describe.skipIf(!Activity)('a part that was hidden and shows again', () => {
  const change = vi.fn();
  beforeEach(() => change.mockClear());
  test.each<[string, ReactElement]>([
    [
      'a menu',
      <Menu key="menu" trigger={<Button>Open</Button>} onOpenChange={change}>
        <MenuItem>Copy</MenuItem>
      </Menu>,
    ],
    [
      'a popover',
      <Popover key="popover" title="Facts" trigger={<Button>Open</Button>} onOpenChange={change}>
        <Button>Inside</Button>
      </Popover>,
    ],
    [
      'a list of choices',
      <ChoiceMenu
        key="choices"
        label="Model"
        searchLabel="Search"
        trigger={<Button>Open</Button>}
        groups={[
          {
            options: [
              { value: 'a', label: 'First' },
              { value: 'b', label: 'Second' },
            ],
          },
        ]}
        value="a"
        onValueChange={nothing}
        onOpenChange={change}
      />,
    ],
  ])('closes %s and leaves the focus where the person is', async (_, part) => {
    const screen = await render(<Kept>{part}</Kept>);
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.poll(popups).toHaveLength(1);
    change.mockClear();
    await away(screen, part);
    expect(popups()).toEqual([]);
    await page.getByRole('button', { name: 'Beside' }).click();
    await back(screen, part);
    expect(popups()).toEqual([]);
    expect(change).toHaveBeenCalledExactlyOnceWith(false, expect.objectContaining({ reason: 'outside' }));
    await expect.element(page.getByRole('button', { name: 'Beside' })).toHaveFocus();
    // It opens again as always.
    await page.getByRole('button', { name: 'Open' }).click();
    await expect.poll(popups).toHaveLength(1);
    await userEvent.keyboard('{Escape}');
    await expect.poll(popups).toEqual([]);
  });

  test('keeps a popover with words that are not saved, and a window', async () => {
    const note = (
      <Popover title="Note" trigger={<Button>Open</Button>} unsaved>
        <TextInput aria-label="Words" />
      </Popover>
    );
    const screen = await render(<Kept>{note}</Kept>);
    await page.getByRole('button', { name: 'Open' }).click();
    await page.getByRole('textbox').fill('My words');
    await away(screen, note);
    await back(screen, note);
    await expect.element(page.getByRole('textbox')).toHaveValue('My words');
    expect(popups()).toEqual(['popover']);
    await screen.unmount();
    const question = (
      <Dialog defaultOpen title="Question">
        Words
      </Dialog>
    );
    const other = await render(<Kept>{question}</Kept>);
    await expect.poll(popups).toEqual(['dialog']);
    await away(other, question);
    expect(popups()).toEqual([]);
    await back(other, question);
    expect(popups()).toEqual(['dialog']);
  });

  test('writes nothing around an inner workspace, and takes no closed part in and out of use', async () => {
    const inner = (
      <Workspace
        panel={{ id: 'facts', label: 'Details', open: false, onOpenChange: nothing, content: 'Facts' }}
        sidebar={{ label: 'Parts', open: false, onOpenChange: nothing, content: 'Parts' }}
      >
        Words
      </Workspace>
    );
    const around = (hidden: boolean): ReactElement => (
      <Workspace>
        <Kept hidden={hidden}>{inner}</Kept>
      </Workspace>
    );
    const screen = await render(around(false));
    await pictures(3);
    const off = document.querySelectorAll('[inert]').length;
    expect(off).toBeGreaterThan(0);
    const writes: string[] = [];
    const observer = new MutationObserver((all) => {
      for (const { attributeName, target } of all)
        if (target instanceof Element) writes.push(`${target.className} ${attributeName ?? ''}`);
    });
    observer.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ['inert', 'data-nested', 'class'],
    });
    await screen.rerender(around(true));
    await pictures(3);
    await screen.rerender(around(false));
    await pictures(3);
    expect(writes).toEqual([]);
    expect(document.querySelectorAll('[inert]')).toHaveLength(off);
    observer.disconnect();
  });
});

const rows = (count: number): RowItem[] =>
  Array.from({ length: count }, (_, at) => ({ id: `r${String(at)}`, title: `Row ${String(at)}` }));
const isSeen = (id: string): boolean => {
  const row = document.querySelector(`[data-key="${id}"]`)?.getBoundingClientRect();
  const view = document.querySelector('.nd-items')?.getBoundingClientRect();
  return row !== undefined && view !== undefined && row.top >= view.top && row.bottom <= view.bottom;
};

const List = ({ current, count = 300 }: { current: string | undefined; count?: number }): ReactElement => (
  <div className="rows-box">
    <Rows followCurrent label="Rows" rows={rows(count)} current={current} onOpen={nothing} />
  </div>
);

describe('a list that follows its current row', () => {
  test('shows it in the first picture, and again only when it changes', async () => {
    const screen = await render(<List current="r200" />);
    expect(isSeen('r200')).toBe(true);
    await screen.rerender(<List current="r20" />);
    expect(isSeen('r20')).toBe(true);
    // The person goes away from it.
    document.querySelector('.nd-items')?.scrollTo(0, 5000);
    await pictures(4);
    await screen.rerender(<List current="r20" count={301} />);
    await pictures(4);
    expect(isSeen('r20')).toBe(false);
    // A row that is not there yet
    await screen.rerender(<List current="r400" />);
    await screen.rerender(<List current="r400" count={420} />);
    expect(isSeen('r400')).toBe(true);
    // A row in view stays where it is.
    const place = document.querySelector('.nd-items')?.scrollTop;
    await screen.rerender(<List current="r401" count={420} />);
    await pictures(2);
    expect(document.querySelector('.nd-items')?.scrollTop).toBe(place);
  });
});
