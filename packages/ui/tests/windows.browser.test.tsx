// Dialog, Drawer, ConfirmDialog, Reader and SearchDialog: their place, their size and their layers.
import { useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ConfirmDialog,
  Dialog,
  DialogClose,
  Drawer,
  IconButton,
  Reader,
  Row,
  RowList,
  SearchDialog,
  Tabs,
  TextInput,
  type OpenDetails,
  type OpenReason,
} from '../src/index.ts';
import { CloseIcon } from '../src/components/icons.tsx';
import { movement, wait } from './popups.tsx';
import './rooms.css';
import { expectNoFaults } from './setup.ts';

type Change = (open: boolean, details: OpenDetails) => void;
const nothing = (): void => undefined;
const own = { open: true, onOpenChange: nothing };
const many = Array.from({ length: 80 }, (_, line) => <p key={line}>Line {line} of the report</p>);

const drawing = (width: number, height: number): string =>
  `data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="${String(width)}" height="${String(height)}"/>`;
const plan = (width: number, height: number): ReactElement => (
  <Dialog
    {...own}
    size="content"
    title="The plan of the house"
    description={'A long text about the picture. '.repeat(20)}
    actions={<Button>Save it</Button>}
  >
    <img src={drawing(width, height)} alt="A plan" />
  </Dialog>
);
const usage = (content: ReactNode): ReactElement => (
  <Dialog {...own} size="full" title="Usage">
    <Tabs fill label="Usage" options={[{ value: 'all', label: 'All', content }]} />
  </Dialog>
);

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
}
/** The rounded edges: left, top, right, bottom. */
function edges(selector: string): number[] {
  const { left, top, right, bottom } = find(selector).getBoundingClientRect();
  return [left, top, right, bottom].map(Math.round);
}
async function ready(selector = '.nd-modal'): Promise<void> {
  await expect.poll(() => document.querySelector(selector)?.contains(document.activeElement)).toBe(true);
}
const reasons = (change: ReturnType<typeof vi.fn<Change>>): OpenReason[] =>
  change.mock.calls.map(([, { reason }]) => reason);

beforeEach(async () => {
  await page.viewport(1000, 700);
  movement('0s');
});
afterEach(() => movement(''));

/** A phone opens its keyboard: only the visual part of the window gets smaller. */
function keyboard(height: number): () => void {
  const view = window.visualViewport;
  if (!view) throw new Error('no visual viewport');
  Object.defineProperty(view, 'height', { configurable: true, value: height });
  view.dispatchEvent(new Event('resize'));
  return () => {
    Reflect.deleteProperty(view, 'height');
    view.dispatchEvent(new Event('resize'));
  };
}

describe('Dialog', () => {
  test('on a phone, it is a sheet at the bottom, and stands on the keyboard', async () => {
    await page.viewport(390, 700);
    await render(
      <Dialog {...own} title="Rename" actions={<Button>Save</Button>}>
        <TextInput aria-label="Name" />
      </Dialog>,
    );
    await ready();
    const [left, , right, bottom] = edges('.nd-modal');
    expect([left, right, bottom]).toEqual([0, 390, 700]);
    const close = keyboard(380);
    expect(edges('.nd-modal')[3]).toBe(380);
    close();
    expect(edges('.nd-modal')[3]).toBe(700);
  });

  test('above the keyboard, a long body scrolls and the buttons stay in view', async () => {
    await page.viewport(390, 700);
    await render(
      <Dialog {...own} title="Terms" actions={<Button>Accept</Button>}>
        {many}
      </Dialog>,
    );
    await ready();
    const close = keyboard(380);
    const [, top = 0, , bottom] = edges('.nd-modal');
    expect(top).toBeGreaterThanOrEqual(0);
    expect(bottom).toBe(380);
    expect(edges('.nd-modal-actions')[3]).toBeLessThanOrEqual(380);
    close();
  });

  test('on a phone, the buttons share the width', async () => {
    await page.viewport(390, 700);
    await render(
      <Dialog
        {...own}
        title="Rename"
        actions={
          <>
            <DialogClose>Cancel</DialogClose>
            <Button variant="primary">Save the new name</Button>
          </>
        }
      />,
    );
    await ready();
    const [one, two] = [...document.querySelectorAll('.nd-modal-actions > button')].map((button) =>
      button.getBoundingClientRect(),
    );
    expect(one?.width).toBeCloseTo(two?.width ?? 0, 0);
    expect((one?.width ?? 0) + (two?.width ?? 0)).toBeGreaterThan(330);
  });

  test('a fade shows that there is more above and below', async () => {
    await render(
      <Dialog {...own} title="Terms">
        {many}
      </Dialog>,
    );
    await ready();
    const room = find('.nd-body-room');
    const state = (): boolean[] => ['data-above', 'data-below'].map((name) => room.hasAttribute(name));
    await expect.poll(state).toEqual([false, true]);
    const body = find('.nd-body');
    body.scrollTo(0, 100);
    await expect.poll(state).toEqual([true, true]);
    body.scrollTo(0, body.scrollHeight);
    await expect.poll(state).toEqual([true, false]);
  });

  test('has a name without a visible title', async () => {
    await render(
      <Dialog {...own} aria-label="News">
        <p>Version 2 is here.</p>
      </Dialog>,
    );
    await expect.element(page.getByRole('dialog', { name: 'News' })).toBeVisible();
    expect(document.querySelector('.nd-modal-title')).toBeNull();
    await expectNoFaults();
  });

  test('with `full`, a picture takes almost the complete window and nothing scrolls', async () => {
    const picture =
      'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" width="900" height="600"><rect width="900" height="600"/></svg>';
    await render(
      <Dialog {...own} size="full" aria-label="A map">
        <img src={picture} alt="A map" className="test-picture" />
      </Dialog>,
    );
    await ready();
    const [left = 0, top = 0, right = 0, bottom = 0] = edges('.nd-modal');
    expect(right - left).toBeGreaterThan(960);
    expect(bottom - top).toBeGreaterThan(660);
    const body = find('.nd-body');
    expect(body.scrollHeight).toBe(body.clientHeight);
    expect(find('img').getBoundingClientRect().height).toBeGreaterThan(600);
  });

  test('with `content`, it is as wide as the picture, and a large one is complete', async () => {
    const screen = await render(plan(500, 100));
    await ready();
    const wide = (): number => find('.nd-modal').getBoundingClientRect().width;
    await expect.poll(wide).toBeGreaterThan(500);
    expect(wide()).toBeLessThan(560);
    await screen.rerender(plan(40, 40));
    await expect.poll(wide).toBe(320);
    await screen.rerender(plan(3000, 2000));
    await expect.poll(() => find('img').getBoundingClientRect().height).toBeGreaterThan(200);
    expect(wide()).toBeLessThanOrEqual(1000);
    expect(find('img').getBoundingClientRect().height).toBeLessThan(500);
    const body = find('.nd-body');
    expect(body.scrollWidth).toBe(body.clientWidth);
  });

  test('the larger area of a small button at the end is not more content', async () => {
    await render(
      <Dialog {...own} title="Notes">
        {many}
        <IconButton size="tiny" label="Copy" className="test-area">
          <CloseIcon />
        </IconButton>
      </Dialog>,
    );
    await ready();
    const [body, modal] = [find('.nd-body'), find('.nd-body-room')];
    // The focus went to the button.
    body.scrollTop = 0;
    await expect.poll(() => modal.hasAttribute('data-below')).toBe(true);
    // The button is the last thing that a person sees.
    body.scrollTop += find('.test-area').getBoundingClientRect().bottom - body.getBoundingClientRect().bottom;
    await expect.poll(() => modal.hasAttribute('data-below')).toBe(false);
  });

  test('a part above the content stays while the content scrolls', async () => {
    await render(
      <Dialog {...own} title="Files" before={<TextInput aria-label="Find a file" />}>
        {many}
      </Dialog>,
    );
    await ready();
    await expect.element(page.getByRole('textbox', { name: 'Find a file' })).toHaveFocus();
    const top = find('input').getBoundingClientRect().top;
    find('.nd-body').scrollTop = 400;
    await wait(50);
    expect(find('.nd-body').scrollTop).toBe(400);
    expect(find('input').getBoundingClientRect().top).toBe(top);
  });

  test('the tabs that fill a window have a soft edge while there is more below', async () => {
    const screen = await render(usage(many));
    await ready();
    const panel = find('.nd-tab-panel');
    expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
    if (!CSS.supports('animation-timeline: scroll()')) return;
    const edge = (): number => Number.parseFloat(getComputedStyle(panel).getPropertyValue('--nd-fade-end'));
    await expect.poll(edge).toBeGreaterThan(24);
    panel.scrollTop = panel.scrollHeight;
    await expect.poll(edge).toBe(0);
    panel.scrollTop = 100;
    await expect.poll(edge).toBeGreaterThan(24);
    await screen.rerender(usage('One line'));
    await expect.poll(edge).toBe(0);
  });
});

const settings = (close: ReactElement): ReactElement => <header>Settings {close}</header>;

/** A dialog that brings its own head: a list at the start, and a page beside it. Both scroll alone. */
function Plain({
  size,
  children = settings,
}: {
  size?: 'large' | 'full';
  children?: (close: ReactElement) => ReactNode;
}): ReactElement {
  return (
    <Dialog
      header={false}
      aria-label="Settings"
      trigger={<Button>Open</Button>}
      {...(size ? { size } : undefined)}
    >
      {(close) => (
        <>
          {children(close)}
          <div className="test-pages">
            <div id="list">
              <Button>First page</Button>
              {many}
            </div>
            <div id="page">
              <Button>Save</Button>
              {many}
            </div>
          </div>
        </>
      )}
    </Dialog>
  );
}
async function openPlain(): Promise<void> {
  await page.getByRole('button', { name: 'Open' }).click();
  await ready();
}

describe('Dialog without a head', () => {
  test.each([
    ['full', 1000, 700, [16, 16, 984, 684]],
    ['large', 1000, 700, [116, 16, 884, 684]],
    ['large', 1000, 900, [116, 98, 884, 802]],
    ['full', 390, 700, [0, 0, 390, 700]],
    ['large', 390, 700, [0, 0, 390, 700]],
    // A phone on its side
    ['full', 844, 390, [0, 0, 844, 390]],
  ] as const)('%s at %i × %i has a fixed size, without padding', async (size, width, height, place) => {
    await page.viewport(width, height);
    await render(<Plain size={size} />);
    await openPlain();
    await expect.poll(() => edges('.nd-modal')).toEqual(place);
    const [left, top] = edges('.nd-modal > header');
    // Only a dialog with a border around it has a line there.
    const line = place[0] === 0 ? 0 : 1;
    expect([left, top]).toEqual([place[0] + line, place[1] + line]);
    expect(find('.nd-modal').scrollHeight).toBe(find('.nd-modal').clientHeight);
    find('#list').scrollTo(0, 300);
    expect([find('#list').scrollTop, find('#page').scrollTop]).toEqual([300, 0]);
    expect(edges('#page')[3]).toBeLessThanOrEqual(place[3]);
  });

  test('stands on the keyboard of a phone, and its head stays in view', async () => {
    await page.viewport(390, 700);
    await render(<Plain />);
    await openPlain();
    const close = keyboard(380);
    expect(edges('.nd-modal')).toEqual([0, 0, 390, 380]);
    close();
    expect(edges('.nd-modal')).toEqual([0, 0, 390, 700]);
  });

  test('has a name, and the button in its head closes it', async () => {
    await render(<Plain />);
    await openPlain();
    await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await expectNoFaults();
    const button = page.getByRole('button', { name: 'Close' });
    expect(button.all()).toHaveLength(1);
    expect(find('.nd-modal > header').contains(button.element())).toBe(true);
    await button.click();
    await expect.poll(() => document.querySelector('.nd-modal')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'Open' })).toHaveFocus();
  });

  test('shows its own button if the content has none, also for a time', async () => {
    const screen = await render(<Plain>{() => <header>Settings</header>}</Plain>);
    await openPlain();
    const button = page.getByRole('button', { name: 'Close' });
    expect(button.all()).toHaveLength(1);
    expect(edges('.nd-modal-close')[2]).toBeLessThan(984);
    await screen.rerender(<Plain />);
    expect(document.querySelector('.nd-modal-close')).toBeNull();
    expect(button.all()).toHaveLength(1);
    await screen.rerender(<Plain>{() => <DialogClose>Done</DialogClose>}</Plain>);
    expect(button.all()).toHaveLength(0);
    await screen.rerender(<Plain>{() => 'Settings'}</Plain>);
    await button.click();
    await expect.poll(() => document.querySelector('.nd-modal')).toBeNull();
  });
});

/** Pulls the element down with a finger. */
async function pull(
  selector: string,
  way: number,
  end: 'pointerup' | 'pointercancel' = 'pointerup',
): Promise<void> {
  const element = find(selector);
  const popup = find('.nd-modal');
  const { left, top } = element.getBoundingClientRect();
  // A script cannot hold a pointer that does not exist.
  popup.setPointerCapture = nothing;
  const send = (type: string, y: number): void => {
    element.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        isPrimary: true,
        pointerId: 7,
        pointerType: 'touch',
        clientX: left + 5,
        clientY: top + 3 + y,
      }),
    );
  };
  send('pointerdown', 0);
  for (const part of [0.3, 0.7, 1]) send('pointermove', way * part);
  send(end, way);
  await wait(50);
}

describe('Drawer', () => {
  test('on a phone, it is at the bottom and at most 85% high', async () => {
    await page.viewport(390, 700);
    await render(
      <Drawer {...own} title="Details" actions={<Button>Open</Button>}>
        {many}
      </Drawer>,
    );
    await ready();
    expect(edges('.nd-modal')).toEqual([0, 105, 390, 700]);
    expect(getComputedStyle(find('.nd-modal-handle')).display).toBe('block');
    expect(edges('.nd-modal-actions')[3]).toBeLessThanOrEqual(700);
  });

  test('a pull down of 80 closes it, a shorter one or a broken one does not', async () => {
    await page.viewport(390, 700);
    const change = vi.fn<Change>();
    await render(
      <Drawer open onOpenChange={change} title="Details">
        Text
      </Drawer>,
    );
    await ready();
    const before = edges('.nd-modal');
    await pull('.nd-modal-handle', 70);
    expect(change).not.toHaveBeenCalled();
    await pull('.nd-modal-title', 120, 'pointercancel');
    expect(change).not.toHaveBeenCalled();
    expect(edges('.nd-modal')).toEqual(before);
    await pull('.nd-modal-handle', 85);
    expect(reasons(change)).toEqual(['pull']);
    // The application kept it open, so it goes back to its place.
    await expect.poll(() => edges('.nd-modal')).toEqual(before);
    await pull('.nd-modal-title', 85);
    expect(reasons(change)).toEqual(['pull', 'pull']);
  });

  test('a pull does nothing in a wide window', async () => {
    const change = vi.fn<Change>();
    await render(
      <Drawer open onOpenChange={change} title="Details">
        Text
      </Drawer>,
    );
    await ready();
    expect(getComputedStyle(find('.nd-modal-handle')).display).toBe('none');
    await pull('.nd-modal-title', 200);
    expect(change).not.toHaveBeenCalled();
    expect(edges('.nd-modal')[1]).toBe(0);
  });
});

function Ask({
  end = false,
  onChange = nothing,
  anchor = '#control',
  children,
  ...rest
}: {
  /** The control is in the last corner of the window. */
  end?: boolean;
  onChange?: Change;
  anchor?: string;
  children?: ReactNode;
  disabled?: boolean;
  cancelLabel?: string;
  onConfirm?: () => unknown;
  extraAction?: { label: string; icon?: ReactElement; onClick: () => void };
}): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" id="control" className={end ? 'test-spot test-spot-end' : 'test-spot'}>
        Delete
      </button>
      <button type="button" id="ask" onClick={() => setOpen(true)}>
        Ask
      </button>
      <ConfirmDialog
        onConfirm={nothing}
        {...rest}
        open={open}
        anchor={open ? document.querySelector(anchor) : null}
        onOpenChange={(next, details) => {
          onChange(next, details);
          setOpen(next);
        }}
        title="Delete 2 files?"
        description="You cannot get them back."
        confirmLabel="Delete them"
        variant="danger"
      >
        {children}
      </ConfirmDialog>
    </>
  );
}
async function ask(): Promise<void> {
  find('#ask').click();
  await ready('.nd-confirm');
}
const closed = () => expect.poll(() => document.querySelector('.nd-confirm')).toBeNull();
const shade = (): string => getComputedStyle(find('.nd-backdrop')).backgroundColor;

describe('ConfirmDialog', () => {
  test('a safe question can start on its action, and one with a loss cannot', async () => {
    const done = vi.fn<() => void>();
    const screen = await render(
      <ConfirmDialog
        {...own}
        title="Restart now?"
        confirmLabel="Restart"
        initialFocus="confirm"
        onConfirm={done}
      />,
    );
    await expect.element(page.getByRole('button', { name: 'Restart' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => done.mock.calls.length).toBe(1);
    await screen.unmount();
    const wrong = { variant: 'danger', initialFocus: 'confirm' };
    await render(
      // @ts-expect-error -- the types do not permit this
      <ConfirmDialog {...own} {...wrong} title="Delete it?" confirmLabel="Delete" onConfirm={done} />,
    );
    await expect.element(page.getByRole('button', { name: 'Cancel' })).toHaveFocus();
  });

  test('beside its control, three buttons have one line, and a long text does not make it wider', async () => {
    await render(
      <Ask extraAction={{ label: 'Archive both', icon: <CloseIcon />, onClick: nothing }}>
        {'A long text about these files. '.repeat(10)}
      </Ask>,
    );
    await ask();
    const [left = 0, , right = 0] = edges('.nd-confirm');
    expect(right - left).toBeGreaterThan(320);
    expect(right - left).toBeLessThanOrEqual(416);
    const buttons = [...document.querySelectorAll('.nd-confirm button')];
    expect(buttons).toHaveLength(3);
    expect(new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top))).size).toBe(1);
    // The window grows a little while it opens.
    await expect.poll(() => find('.nd-modal-extra svg').getBoundingClientRect().width).toBe(16);
  });

  test('stands below its control, at most 320 wide, without a dim, and is modal', async () => {
    await render(<Ask />);
    await ask();
    const [left = 0, top, right = 0] = edges('.nd-confirm');
    expect([left, top]).toEqual([300, 236]);
    expect(right - left).toBe(320);
    expect(shade()).toBe('rgba(0, 0, 0, 0)');
    await expect.element(page.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    // The Tab key stays in it.
    for (let count = 0; count < 5; count++) {
      await userEvent.keyboard('{Tab}');
      expect(find('.nd-confirm').contains(document.activeElement)).toBe(true);
    }
  });

  test('goes above a control at the bottom, and stays in the window', async () => {
    await render(<Ask end />);
    await ask();
    const [, , right, bottom] = edges('.nd-confirm');
    expect([right, bottom]).toEqual([992, 634]);
  });

  test('follows its control, and goes to the middle with a dim if the control leaves', async () => {
    await render(<Ask />);
    await ask();
    const control = find('#control');
    control.style.top = '300px';
    window.dispatchEvent(new Event('scroll'));
    expect(edges('.nd-confirm').slice(0, 2)).toEqual([300, 336]);
    control.style.top = '-200px';
    window.dispatchEvent(new Event('scroll'));
    const [left = 0, , right = 0] = edges('.nd-confirm');
    expect((left + right) / 2).toBe(500);
    expect(shade()).not.toBe('rgba(0, 0, 0, 0)');
  });

  test('is in the middle on a phone, and without a control', async () => {
    await render(<Ask anchor="#nobody" />);
    await ask();
    const [left = 0, , right = 0] = edges('.nd-confirm');
    expect((left + right) / 2).toBe(500);
    await page.viewport(390, 700);
    await expect.poll(() => edges('.nd-confirm').reduce((sum, edge) => sum + edge)).toBe(390 + 700);
  });

  test('a press outside cancels it beside its control, and does nothing in the middle', async () => {
    const change = vi.fn<Change>();
    const screen = await render(<Ask onChange={change} />);
    await ask();
    await userEvent.click(document.documentElement, { position: { x: 900, y: 600 } });
    await closed();
    expect(reasons(change)).toEqual(['outside']);
    await screen.unmount();
    change.mockClear();
    await render(<Ask anchor="#nobody" onChange={change} />);
    await ask();
    await userEvent.click(document.documentElement, { position: { x: 900, y: 600 } });
    await wait(50);
    expect(change).not.toHaveBeenCalled();
    expect(document.querySelector('.nd-confirm')).not.toBeNull();
  });

  test('a press on its control cancels it and does not ask again', async () => {
    const change = vi.fn<Change>();
    await render(<Ask anchor="#ask" onChange={change} />);
    await ask();
    const { left, top } = find('#ask').getBoundingClientRect();
    await userEvent.click(document.documentElement, { position: { x: left + 5, y: top + 5 } });
    await closed();
    await wait(50);
    expect(document.querySelector('.nd-confirm')).toBeNull();
    expect(reasons(change)).toEqual(['outside']);
  });

  test('has content, a different word for Cancel and an action that is off', async () => {
    const confirm = vi.fn<() => void>();
    const screen = await render(
      <Ask disabled cancelLabel="Keep" onConfirm={confirm}>
        <TextInput aria-label="Name" />
      </Ask>,
    );
    await ask();
    await expect.element(page.getByRole('button', { name: 'Keep' })).toHaveFocus();
    const action = page.getByRole('button', { name: 'Delete them' });
    await expect.element(action).toBeDisabled();
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toBeVisible();
    await expectNoFaults();
    await screen.rerender(<Ask cancelLabel="Keep" onConfirm={confirm} />);
    await action.click();
    expect(confirm).toHaveBeenCalledOnce();
    await closed();
  });

  test('the extra action is at the start, closes it and says why', async () => {
    const change = vi.fn<Change>();
    const archive = vi.fn<() => void>();
    await render(<Ask onChange={change} extraAction={{ label: 'Archive', onClick: archive }} />);
    await ask();
    const extra = page.getByRole('button', { name: 'Archive' });
    const cancel = page.getByRole('button', { name: 'Cancel' });
    expect(extra.element().getBoundingClientRect().right).toBeLessThan(
      cancel.element().getBoundingClientRect().left,
    );
    await extra.click();
    await closed();
    expect(archive).toHaveBeenCalledOnce();
    expect(reasons(change)).toEqual(['extra-action']);
  });
});

function Files({ long = true, onChange = nothing }: { long?: boolean; onChange?: Change }): ReactElement {
  const [row, setRow] = useState<Element | null>(null);
  return (
    <div className="test-narrow">
      <RowList label="Files">
        {['one.txt', 'two.txt', 'three.txt'].map((file) => (
          <Row key={file} onClick={(event) => setRow(event.currentTarget)}>
            {file}
          </Row>
        ))}
      </RowList>
      <Reader
        open={row !== null}
        anchor={row}
        title="two.txt"
        onOpenChange={(next, details) => {
          onChange(next, details);
          setRow(null);
        }}
      >
        {long ? many : 'Short'}
      </Reader>
    </div>
  );
}
const rowOf = (name: string): Element => {
  const row = page.getByRole('button', { name, includeHidden: true }).element().closest('.nd-row');
  if (!row) throw new Error('no row');
  return row;
};

describe('Reader', () => {
  test('is beside its row, at most 80% high, and the row stays bright', async () => {
    await render(<Files />);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    const row = rowOf('two.txt').getBoundingClientRect();
    const [left, top = 0, , bottom = 0] = edges('.nd-reader');
    expect(left).toBe(Math.round(row.right + 6));
    expect(bottom - top).toBe(560);
    expect(shade()).not.toBe('rgba(0, 0, 0, 0)');
    // The dim has a hole at the row, and only there.
    const dim = find('.nd-backdrop');
    const on = (x: number, y: number): boolean => document.elementsFromPoint(x, y).includes(dim);
    expect(on(row.left + 40, row.top + row.height / 2)).toBe(false);
    expect(on(row.left + 40, row.bottom + 5)).toBe(true);
    expect(on(row.left + 40, row.top - 5)).toBe(true);
    await expectNoFaults();
  });

  test('on a phone, it is at the bottom, and a pull closes it', async () => {
    await page.viewport(390, 700);
    const change = vi.fn<Change>();
    await render(<Files onChange={change} />);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    await expect.poll(() => edges('.nd-reader')).toEqual([0, 105, 390, 700]);
    expect(find('.nd-backdrop').style.clipPath).toBe('');
    await pull('.nd-modal-handle', 90);
    await expect.poll(() => document.querySelector('.nd-reader')).toBeNull();
    expect(reasons(change)).toEqual(['pull']);
  });

  test('a press on the bright row closes it and does not open it again, and Escape gives the focus back', async () => {
    const change = vi.fn<Change>();
    await render(<Files long={false} onChange={change} />);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    const { left, top } = rowOf('two.txt').getBoundingClientRect();
    await userEvent.click(document.documentElement, { position: { x: left + 40, y: top + 10 } });
    await expect.poll(() => document.querySelector('.nd-reader')).toBeNull();
    await wait(50);
    expect(document.querySelector('.nd-reader')).toBeNull();
    expect(reasons(change)).toEqual(['outside']);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.querySelector('.nd-reader')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'two.txt' })).toHaveFocus();
  });

  test('from right to left, it is at the left of its row', async () => {
    const screen = await render(
      <div dir="rtl">
        <Files long={false} />
      </div>,
    );
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    expect(screen.container.querySelector('.nd-row')).not.toBeNull();
    expect(edges('.nd-reader')[2]).toBe(Math.round(rowOf('two.txt').getBoundingClientRect().left - 6));
  });
});

describe('SearchDialog', () => {
  const options = [
    { value: 'a', label: 'report.pdf', group: 'Files' },
    { value: 'b', label: 'release.md', group: 'Files' },
    { value: 'c', label: 'Reading list', group: 'Pages' },
  ];

  test('starts at the present choice, and its field can have a name of its own', async () => {
    const projects = Array.from({ length: 80 }, (_, at) => ({
      value: `p${String(at)}`,
      label: `Project ${String(at)}`,
    }));
    await render(
      <SearchDialog
        {...own}
        label="New note"
        fieldLabel="Search in projects"
        query=""
        onQueryChange={nothing}
        options={projects}
        start="p60"
        current="p60"
        onTake={nothing}
      />,
    );
    await expect.element(page.getByRole('dialog', { name: 'New note' })).toBeVisible();
    await expect.element(page.getByRole('combobox', { name: 'Search in projects' })).toHaveFocus();
    const row = page.getByRole('option', { name: 'Project 60' });
    await expect.element(row).toHaveAttribute('aria-selected', 'true');
    await expect.element(row).toHaveAttribute('aria-current', 'true');
    const [box, place] = [
      find('.nd-choices-list').getBoundingClientRect(),
      row.element().getBoundingClientRect(),
    ];
    expect(place.top).toBeGreaterThanOrEqual(box.top);
    expect(place.bottom).toBeLessThanOrEqual(box.bottom);
  });

  test('moves in the rows from the field, and the preview shows the highlighted one', async () => {
    const take = vi.fn<(value: string) => void>();
    const change = vi.fn<Change>();
    function Search(): ReactElement {
      const [query, setQuery] = useState('');
      const [at, setAt] = useState<string | null>(null);
      const [open, setOpen] = useState(true);
      return (
        <SearchDialog
          label="Search"
          open={open}
          onOpenChange={(next, details) => {
            change(next, details);
            setOpen(next);
          }}
          query={query}
          onQueryChange={setQuery}
          onHighlight={setAt}
          onTake={take}
          options={options.filter(({ label }) => label.toLowerCase().includes(query))}
          preview={<p id="preview">{at}</p>}
          foot="All results"
        />
      );
    }
    await render(<Search />);
    const field = page.getByRole('combobox', { name: 'Search' });
    await expect.element(field).toHaveFocus();
    expect(find('.nd-finder').getBoundingClientRect().top).toBeLessThanOrEqual(96);
    expect(find('#preview').textContent).toBe('a');
    await userEvent.keyboard('{ArrowDown}');
    await expect.poll(() => find('#preview').textContent).toBe('b');
    await expect.element(field).toHaveFocus();
    const before = find('.nd-finder').getBoundingClientRect().top;
    await userEvent.keyboard('list');
    await expect.poll(() => find('#preview').textContent).toBe('c');
    expect(find('.nd-finder').getBoundingClientRect().top).toBe(before);
    await expectNoFaults();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => document.querySelector('.nd-finder')).toBeNull();
    expect(take.mock.calls).toEqual([['c']]);
    expect(reasons(change)).toEqual(['item']);
  });

  test('is in the window on a phone, also with the keyboard', async () => {
    await page.viewport(390, 700);
    await render(
      <SearchDialog
        {...own}
        label="Search"
        query=""
        onQueryChange={nothing}
        onTake={nothing}
        preview="Preview"
        foot="Foot"
        options={Array.from({ length: 60 }, (_, row) => ({
          value: String(row),
          label: `Row ${String(row)}`,
        }))}
      />,
    );
    await ready();
    expect(getComputedStyle(find('.nd-finder-preview')).display).toBe('none');
    const close = keyboard(380);
    const [left = 0, top = 0, right = 0, bottom = 0] = edges('.nd-finder');
    expect([left, top, right].every((edge) => edge >= 0 && edge <= 390)).toBe(true);
    expect(bottom).toBeLessThanOrEqual(380);
    expect(edges('.nd-finder-foot')[3]).toBeLessThanOrEqual(380);
    close();
  });
});

describe('the layers', () => {
  test('a question dims the dialog below it, and this one dims the side panel', async () => {
    const window = (name: string, inside: ReactElement | null): ReactElement =>
      name === 'drawer' ? (
        <Drawer {...own} title="Details">
          {inside}
        </Drawer>
      ) : (
        <Dialog {...own} title="Rename">
          {inside}
        </Dialog>
      );
    await render(
      window(
        'drawer',
        window(
          'dialog',
          <ConfirmDialog {...own} anchor={null} title="Stop?" confirmLabel="Stop" onConfirm={nothing} />,
        ),
      ),
    );
    await ready('.nd-confirm');
    const layers = [...document.querySelectorAll('.nd-backdrop, .nd-modal')];
    const order = ['.nd-backdrop', '.nd-drawer', '.nd-backdrop', '.nd-dialog', '.nd-backdrop', '.nd-confirm'];
    expect(layers.map((layer, index) => layer.matches(order[index] ?? ''))).toEqual(order.map(() => true));
    // What the user sees at the middle of the window, from the top.
    const seen = document.elementsFromPoint(500, 350).filter((element) => layers.includes(element));
    expect(seen).toEqual([layers[5], layers[4], layers[3], layers[2], layers[0]]);
    const dims = [...document.querySelectorAll('.nd-backdrop')].map(
      (dim) => getComputedStyle(dim).backgroundColor,
    );
    expect(new Set(dims).size).toBe(1);
    expect(dims[0]).not.toBe('rgba(0, 0, 0, 0)');
  });
});
