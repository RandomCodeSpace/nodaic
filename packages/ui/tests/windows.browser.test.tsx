// Dialog, Drawer, ConfirmDialog, Reader and SearchDialog: their place, their size and their layers.
import { createRef, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Card,
  CommandPalette,
  ConfirmDialog,
  Dialog,
  DialogClose,
  Drawer,
  Popover,
  Progress,
  IconButton,
  Reader,
  Row,
  RowList,
  ScrollArea,
  SearchDialog,
  Skeleton,
  SearchFilter,
  SearchInput,
  Tabs,
  TextInput,
  type OpenDetails,
  type OpenReason,
} from '../src/index.ts';
import { CloseIcon } from '../src/components/icons.tsx';
import { movement, wait } from './popups.tsx';
import './rooms.css';
import { expectNoFaults, setLook } from './setup.ts';
import { still } from './workspace-tools.ts';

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
  setLook('paper', 'light');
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

/** The line below the letters of an element, from the place of an empty part in the same line. */
const baseOf = (element: Element): number => {
  const mark = document.createElement('span');
  mark.className = 'test-mark';
  element.append(mark);
  const { bottom } = mark.getBoundingClientRect();
  mark.remove();
  return bottom;
};

/** The distances of the closing button from the top and the end of its window. A higher window starts higher. */
const cornerOf = (): number[] => {
  const [button, window] = [edges('.nd-modal-close'), edges('.nd-modal')];
  return [(button[1] ?? 0) - (window[1] ?? 0), (window[2] ?? 0) - (button[2] ?? 0)];
};

describe('the head and the foot', () => {
  const hints = [{ keys: 'J', label: 'Next' }];

  const meter = (
    <>
      <Progress label="Done" value={3} max={8} className="test-meter" />
      <span id="aside">3 done of 8</span>
    </>
  );

  test.each([
    ['Dialog', (title: string) => <Dialog {...own} title={title} aside={meter} />],
    ['Drawer', (title: string) => <Drawer {...own} title={title} aside={meter} />],
    ['Reader', (title: string) => <Reader {...own} anchor={null} title={title} aside={meter} />],
  ])('%s: the aside is at the end of the head, before the close button', async (_, windowWith) => {
    const screen = await render(windowWith('Todos'));
    await ready();
    const middle = (selector: string): number => {
      const { top, height } = find(selector).getBoundingClientRect();
      return top + height / 2;
    };
    const close = edges('.nd-modal-close');
    const corner = cornerOf();
    expect((close[0] ?? 0) - (edges('#aside')[2] ?? 0)).toBeGreaterThanOrEqual(0);
    expect((close[0] ?? 0) - (edges('#aside')[2] ?? 0)).toBeLessThanOrEqual(12);
    expect(middle('.nd-modal-close')).toBeCloseTo(middle('.nd-modal-title'), 0);
    expect(Math.abs(baseOf(find('#aside')) - baseOf(find('.nd-modal-title')))).toBeLessThanOrEqual(0.75);
    await expectNoFaults();
    // Without room for both, it has a line of its own, and nothing is cut.
    await screen.rerender(
      windowWith('A long name of a file with many words in it for a window that is not so wide'),
    );
    expect(edges('#aside')[1]).toBeGreaterThanOrEqual(edges('.nd-modal-title')[3] ?? 0);
    expect(edges('.nd-window-aside')[0]).toBe(edges('.nd-modal-title')[0]);
    expect(cornerOf()).toEqual(corner);
    expect(find('.nd-modal-title').scrollWidth).toBeLessThanOrEqual(find('.nd-modal-title').clientWidth);
  });

  test('in a popover, the aside ends at the edge of the content', async () => {
    await render(
      <Popover {...own} anchor={{ x: 50, y: 50 }} title="Usage" aside={<span id="aside">96% left</span>}>
        <p id="content">A text that makes the popover a little wider</p>
      </Popover>,
    );
    await expect.poll(() => document.querySelector('.nd-popover')).not.toBeNull();
    await expect.poll(() => (edges('.nd-popover')[2] ?? 0) - (edges('#aside')[2] ?? 0)).toBe(13);
    expect(Math.abs(baseOf(find('#aside')) - baseOf(find('.nd-popover-title')))).toBeLessThanOrEqual(0.75);
  });

  test('the keys stand in a quiet foot, beside the buttons, and not on a phone', async () => {
    const screen = await render(
      <Reader {...own} anchor={null} title="File" hints={hints}>
        Text
      </Reader>,
    );
    await ready();
    expect(find('.nd-modal-hints').textContent).toBe('J Next');
    await expectNoFaults();
    await screen.rerender(
      <Reader {...own} anchor={null} title="File" hints={hints} actions={<Button>Open</Button>}>
        Text
      </Reader>,
    );
    const button = page.getByRole('button', { name: 'Open' }).element().getBoundingClientRect();
    const keys = find('.nd-modal-hints').getBoundingClientRect();
    expect(keys.top + keys.height / 2).toBeCloseTo(button.top + button.height / 2, 0);
    expect(keys.right).toBeLessThan(button.left);
    await page.viewport(390, 700);
    await expect.poll(() => getComputedStyle(find('.nd-modal-hints')).display).toBe('none');
  });
});

const ground = (selector: string): string => getComputedStyle(find(selector)).backgroundColor;

/** Each part has a ground that is different from the one before it. */
const steps = (...parts: string[]): void => {
  for (const [at, part] of parts.slice(1).entries()) expect(ground(part)).not.toBe(ground(parts[at] ?? ''));
};

describe('the grounds', () => {
  test.each([
    ['paper', 'light'],
    ['paper', 'dark'],
    ['transit', 'light'],
    ['transit', 'dark'],
  ] as const)(
    '%s %s: a card in a window or in a card has no edge, and each step is visible',
    async (look, scheme) => {
      setLook(look, scheme);
      const card = (
        <Card id="one">
          <Card id="two">
            <Card id="three">Text</Card>
          </Card>
        </Card>
      );
      const onPage = await render(card);
      expect(getComputedStyle(find('#one')).boxShadow).not.toBe('none');
      expect(getComputedStyle(find('#two')).boxShadow).toBe('none');
      steps('#one', '#two', '#three');
      await onPage.unmount();
      for (const around of [
        <Dialog key="" {...own} title="Files" size="large">
          {card}
        </Dialog>,
        <Dialog key="" {...own} title="Files">
          {card}
        </Dialog>,
        <Drawer key="" {...own} title="Files">
          {card}
        </Drawer>,
        <Reader key="" {...own} anchor={null} title="Files">
          {card}
        </Reader>,
      ]) {
        const screen = await render(around);
        await ready();
        expect(getComputedStyle(find('#one')).boxShadow).toBe('none');
        steps('.nd-modal', '#one', '#two', '#three');
        await screen.unmount();
      }
      const popover = await render(
        <Popover {...own} anchor={{ x: 10, y: 10 }} title="Files">
          {card}
        </Popover>,
      );
      await expect.poll(() => document.querySelector('.nd-popover')).not.toBeNull();
      steps('.nd-popover', '#one', '#two');
      await popover.unmount();
      setLook('paper', 'light');
    },
  );
});

type Opening = Pick<typeof own, 'open' | 'onOpenChange'>;

/** Opens from a button, as an application does it. */
function Opened({ windowWith }: { windowWith: (parts: Opening) => ReactElement }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button id="open" onClick={() => setOpen(true)}>
        Open it
      </Button>
      {windowWith({ open, onOpenChange: () => setOpen(false) })}
    </>
  );
}

const renameWith = (parts: Opening): ReactElement => (
  <Dialog {...parts} title="Rename">
    <Button>Before</Button>
    <TextInput aria-label="Name" />
  </Dialog>
);

describe('the first focus', () => {
  const ways = [
    ['a key', async (): Promise<void> => userEvent.keyboard('{Enter}')],
    ['the pointer', async (): Promise<void> => userEvent.click(find('#open'))],
  ] as const;
  const inside = (
    <>
      {many}
      <Button id="first">First</Button>
    </>
  );
  const windowsWithText: [string, (parts: Opening) => ReactElement][] = [
    [
      'Dialog',
      (parts) => (
        <Dialog {...parts} title="Terms" actions={<Button>Accept</Button>}>
          {inside}
        </Dialog>
      ),
    ],
    [
      'Drawer',
      (parts) => (
        <Drawer {...parts} title="Terms">
          {inside}
        </Drawer>
      ),
    ],
    [
      'Reader',
      (parts) => (
        <Reader {...parts} anchor={null} title="Terms">
          {inside}
        </Reader>
      ),
    ],
  ];

  describe.each(ways)('with %s', (_, press) => {
    test.each(windowsWithText)(
      '%s: it is on the text without a ring, the arrow keys scroll, and Tab goes on',
      async (name, windowWith) => {
        await render(<Opened windowWith={windowWith} />);
        find('#open').focus();
        await press();
        await ready();
        const body = find('.nd-modal .nd-body');
        await expect.poll(() => document.activeElement).toBe(body);
        expect(getComputedStyle(body).outlineStyle, name).toBe('none');
        // A screen reader says the name of the window that gets the focus.
        await expect.element(page.getByRole('dialog', { name: 'Terms' })).toBeVisible();
        await expectNoFaults();
        await userEvent.keyboard('{ArrowDown}');
        await expect.poll(() => body.scrollTop).toBeGreaterThan(0);
        await userEvent.keyboard('{Tab}');
        await expect.poll(() => document.activeElement).toBe(find('#first'));
        expect(body.hasAttribute('data-nd-start')).toBe(false);
      },
    );

    test('the first field and `initialFocus` are stronger', async () => {
      const first = await render(<Opened windowWith={renameWith} />);
      find('#open').focus();
      await press();
      await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
      await first.unmount();
      const mine = createRef<HTMLButtonElement>();
      await render(
        <Opened
          windowWith={(parts) => (
            <Reader {...parts} anchor={null} title="Terms" initialFocus={mine}>
              {many}
              <Button ref={mine}>Mine</Button>
            </Reader>
          )}
        />,
      );
      find('#open').focus();
      await press();
      await expect.element(page.getByRole('button', { name: 'Mine' })).toHaveFocus();
    });
  });

  test('a window with its own head has the focus itself, without a ring', async () => {
    await render(
      <Opened
        windowWith={(parts) => (
          <Dialog {...parts} header={false} aria-label="Settings">
            {(close) => close}
          </Dialog>
        )}
      />,
    );
    find('#open').focus();
    await userEvent.keyboard('{Enter}');
    const popup = (): HTMLElement => find('.nd-modal');
    await ready();
    expect(document.activeElement).toBe(popup());
    expect(getComputedStyle(popup()).outlineStyle).toBe('none');
    await userEvent.keyboard('{Tab}');
    await expect.element(page.getByRole('button', { name: 'Close' })).toHaveFocus();
  });
});

describe('the sizes of a dialog', () => {
  test('a normal one is 440 wide, and a short text gives no empty place', async () => {
    const screen = await render(
      <Dialog {...own} title="About">
        Version 2
      </Dialog>,
    );
    await ready();
    const width = (): number => Math.round(find('.nd-modal').getBoundingClientRect().width);
    await expect.poll(width).toBe(440);
    expect(find('.nd-modal').getBoundingClientRect().height).toBeLessThan(110);
    for (const [size, wide] of [
      ['small', 440],
      ['medium', 560],
      ['large', 768],
    ] as const) {
      await screen.rerender(
        <Dialog {...own} title="About" size={size}>
          Version 2
        </Dialog>,
      );
      expect(width()).toBe(wide);
    }
  });
});

describe('Dialog without a head', () => {
  test.each([
    ['full', 1000, 700, [16, 16, 984, 684]],
    ['large', 1000, 700, [116, 16, 884, 684]],
    ['large', 1000, 900, [116, 98, 884, 802]],
    // On a phone, a small part of the page above it says that it is a layer.
    ['full', 390, 700, [0, 8, 390, 700]],
    ['large', 390, 700, [0, 8, 390, 700]],
    // A phone on its side
    ['full', 844, 390, [0, 8, 844, 390]],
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
    await expect.poll(() => edges('.nd-modal')).toEqual([0, 8, 390, 380]);
    close();
    expect(edges('.nd-modal')).toEqual([0, 8, 390, 700]);
    const { borderTopLeftRadius, borderBottomLeftRadius } = getComputedStyle(find('.nd-modal'));
    expect(Number.parseFloat(borderTopLeftRadius)).toBeGreaterThan(8);
    expect(borderBottomLeftRadius).toBe('0px');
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
/** How many shades a person sees. */
/** The shades that a person sees. A new one starts clear, also without a movement, so ask again until it is there. */
const shades = (): number =>
  [...document.querySelectorAll('.nd-backdrop')].filter((dim) => getComputedStyle(dim).opacity !== '0')
    .length;

/** A question at a control in a dialog. */
function Question({ name }: { name: string }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button onClick={() => setOpen(true)}>Ask {name}</Button>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        anchor={open ? document.querySelector(`.ask-${name}`) : null}
        title="Remove this member?"
        confirmLabel="Remove it"
        onConfirm={nothing}
      />
    </>
  );
}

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
    expect(right - left).toBeGreaterThanOrEqual(320);
    expect(right - left).toBeLessThanOrEqual(416);
    const buttons = [...document.querySelectorAll('.nd-confirm button')];
    expect(buttons).toHaveLength(3);
    expect(new Set(buttons.map((button) => Math.round(button.getBoundingClientRect().top))).size).toBe(1);
    // The window grows a little while it opens.
    await expect.poll(() => find('.nd-modal-extra svg').getBoundingClientRect().width).toBe(16);
  });

  test('stands below its control, in a small form, without a dim, and is modal', async () => {
    await render(<Ask />);
    await ask();
    const [left = 0, top, right = 0] = edges('.nd-confirm');
    expect([left, top]).toEqual([300, 236]);
    expect(right - left).toBe(320);
    expect(shades()).toBe(0);
    const title = getComputedStyle(find('.nd-confirm .nd-modal-title'));
    expect([title.fontSize, title.lineHeight]).toEqual(['14px', '20px']);
    expect(getComputedStyle(find('.nd-confirm')).padding).toBe('12px');
    const heights = [...document.querySelectorAll('.nd-confirm button')].map((button) =>
      Math.round(button.getBoundingClientRect().height),
    );
    expect(heights).toEqual([28, 28]);
    await expect.element(page.getByRole('button', { name: 'Cancel' })).toHaveFocus();
    // The Tab key stays in it.
    for (let count = 0; count < 5; count++) {
      await userEvent.keyboard('{Tab}');
      expect(find('.nd-confirm').contains(document.activeElement)).toBe(true);
    }
  });

  test('its control has its open state, and gets its old one back', async () => {
    await render(<Ask />);
    const control = find('#control');
    const attributes = (): string[] => [...control.attributes].map(({ name, value }) => `${name}=${value}`);
    const before = attributes();
    await ask();
    expect(control.getAttribute('aria-expanded')).toBe('true');
    expect(control.hasAttribute('data-popup-open')).toBe(true);
    await userEvent.keyboard('{Escape}');
    await closed();
    expect(attributes()).toEqual(before);
  });

  test('on a phone, the question stands at the bottom, and its control looks as before', async () => {
    await page.viewport(390, 700);
    await render(<Ask />);
    await ask();
    expect(find('#control').hasAttribute('data-popup-open')).toBe(false);
  });

  test.each(['secondary', 'quiet', 'danger', 'primary'] as const)(
    'a %s button has the ground of an open one, with a trigger and with an anchor',
    async (variant) => {
      const at = createRef<HTMLButtonElement>();
      const parts = { title: 'Delete it?', confirmLabel: 'Delete', onConfirm: nothing };
      const anchored = (open: boolean): ReactElement => (
        <>
          <Button ref={at} id="anchor" variant={variant}>
            Delete
          </Button>
          <ConfirmDialog {...own} {...parts} open={open} anchor={at} />
        </>
      );
      const screen = await render(anchored(false));
      const rest = ground('#anchor');
      await screen.rerender(anchored(true));
      await expect.poll(() => ground('#anchor')).not.toBe(rest);
      await ready('.nd-confirm');
      await wait(200);
      const open = ground('#anchor');
      await screen.rerender(anchored(false));
      await expect.poll(() => ground('#anchor')).toBe(rest);
      await screen.unmount();
      await render(
        <ConfirmDialog
          {...parts}
          defaultOpen
          trigger={
            <Button id="trigger" variant={variant}>
              Delete
            </Button>
          }
        />,
      );
      await ready('.nd-confirm');
      await expect.poll(() => ground('#trigger')).toBe(open);
    },
  );

  test('in a narrow dialog, it takes the width that is there', async () => {
    await render(
      <Dialog {...own} aria-label="Small" className="test-tight">
        <Button className="ask-one">Remove</Button>
        <Question name="one" />
      </Dialog>,
    );
    await ready();
    await page.getByRole('button', { name: 'Ask one' }).click();
    await ready('.nd-confirm');
    const [from = 0, , to = 0] = edges('.test-tight');
    expect(to - from).toBe(260);
    await expect.poll(() => edges('.nd-confirm')[0]).toBe(from + 8);
    expect(edges('.nd-confirm')[2]).toBe(to - 8);
  });

  test('goes above a control at the bottom, and stays in the window', async () => {
    await render(<Ask end />);
    await ask();
    const [, , right, bottom] = edges('.nd-confirm');
    // In the end half, the ends are level.
    expect([right, bottom]).toEqual([980, 634]);
  });

  test.each([
    [1000, 700],
    [700, 500],
  ])('at %i × %i, it stays inside of the window with its control', async (width, height) => {
    await page.viewport(width, height);
    await render(
      <Dialog {...own} title="Members">
        {['one', 'two', 'three', 'four'].map((name) => (
          <div key={name} className="test-line">
            {name}
            <Button className={`ask-${name}`}>Remove</Button>
          </div>
        ))}
        {['one', 'four'].map((name) => (
          <Question key={name} name={name} />
        ))}
      </Dialog>,
    );
    await ready();
    for (const name of ['one', 'four']) {
      const [, , end] = edges(`.ask-${name}`);
      await page.getByRole('button', { name: `Ask ${name}` }).click();
      await ready('.nd-confirm');
      // It grows a little while it opens.
      await expect.poll(() => edges('.nd-confirm')[2]).toBe(end);
      const [left = 0, top = 0, right = 0, bottom = 0] = edges('.nd-confirm');
      const [from = 0, over = 0, to = 0, under = 0] = edges('.nd-dialog:not(.nd-confirm)');
      expect(left).toBeGreaterThanOrEqual(from + 8);
      expect(right).toBeLessThanOrEqual(to - 8);
      expect(top).toBeGreaterThanOrEqual(over + 8);
      expect(bottom).toBeLessThanOrEqual(under - 8);
      await userEvent.keyboard('{Escape}');
      await closed();
    }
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
    await expect.poll(shades).toBe(1);
  });

  test('is in the middle without a control, and a sheet at the bottom on a phone', async () => {
    await render(<Ask anchor="#nobody" />);
    await ask();
    const [left = 0, , right = 0] = edges('.nd-confirm');
    expect((left + right) / 2).toBe(500);
    await page.viewport(390, 700);
    await expect
      .poll(() => {
        const [from, , to, bottom] = edges('.nd-confirm');
        return [from, to, bottom];
      })
      .toEqual([0, 390, 700]);
    // As high as a thumb needs
    expect(find('.nd-confirm button').getBoundingClientRect().height).toBeCloseTo(44, 0);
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

function Files({
  long = true,
  showAnchor,
  onChange = nothing,
}: {
  long?: boolean;
  showAnchor?: boolean;
  onChange?: Change;
}): ReactElement {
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
        {...(showAnchor === undefined ? {} : { showAnchor })}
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

/** The frame of the row, 4 px around it */
const placeOfLift = (): number[] => {
  const { left, top, right, bottom } = rowOf('two.txt').getBoundingClientRect();
  return [left - 4, top - 4, right + 4, bottom + 4].map(Math.round);
};
const readerOfRow = (): ReactElement => (
  <Reader {...own} anchor={document.querySelector('#row')} title="File">
    Short
  </Reader>
);

const readerOf = (selector: string): ReactElement => (
  <Reader {...own} anchor={document.querySelector(selector)} title="Files">
    Short
  </Reader>
);
/** A reader for a small button in the content */
const countPlace = { x: 40, y: 316, width: 40, height: 28 };
const countOf = (content: ReactNode): ReactElement => (
  <Reader {...own} anchor={countPlace} title="Files">
    {content}
  </Reader>
);

describe('Reader', () => {
  test('is beside its row, completely in view, and the row is lifted above the shade', async () => {
    await render(<Files />);
    const before = rowOf('two.txt').getBoundingClientRect();
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    const row = rowOf('two.txt');
    const { left, top, right, bottom } = row.getBoundingClientRect();
    // It does not move.
    expect([left, top, right, bottom]).toEqual([before.left, before.top, before.right, before.bottom]);
    expect(edges('.nd-reader').slice(0, 2)).toEqual([right + 12, Math.max(16, top)].map(Math.round));
    expect(edges('.nd-reader')[3]).toBeLessThanOrEqual(684);
    await expect.poll(shades).toBe(1);
    expect(edges('.nd-lift')).toEqual([left - 4, top - 4, right + 4, bottom + 4].map(Math.round));
    expect(getComputedStyle(row).backgroundColor).toBe(getComputedStyle(find('.nd-lift')).borderTopColor);
    // The shade is open at the row, and only there.
    const dim = find('.nd-backdrop');
    const on = (x: number, y: number): boolean => document.elementsFromPoint(x, y).includes(dim);
    expect(on(left + 40, (top + bottom) / 2)).toBe(false);
    expect(on(left + 40, bottom + 5)).toBe(true);
    expect(on(left + 40, top - 5)).toBe(true);
    // A screen reader finds it one time.
    expect(find('.nd-lift').textContent).toBe('');
    expect(document.querySelectorAll('.nd-row')).toHaveLength(3);
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.querySelector('.nd-reader')).toBeNull();
    expect(document.querySelector('.nd-lift, [data-nd-lifted]')).toBeNull();
  });

  test('the lifted row stays right while the page moves and changes', async () => {
    await render(<Files />);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    const list = find('.test-narrow');
    const old = placeOfLift();
    // No event says this.
    list.style.paddingBlockStart = '100px';
    await expect.poll(() => edges('.nd-lift')).toEqual(placeOfLift());
    expect(placeOfLift()).not.toEqual(old);
    expect(edges('.nd-reader')[0]).toBe((placeOfLift()[2] ?? 0) + 8);
    // Out of view, the reader is in the middle, and nothing is lifted.
    list.style.marginBlockStart = '-400px';
    await expect.poll(() => document.querySelector('.nd-lift, [data-nd-lifted]')).toBeNull();
    expect(find('.nd-backdrop').style.clipPath).toBe('');
    list.style.marginBlockStart = '';
    await expect.poll(() => document.querySelector('.nd-lift')).not.toBeNull();
    expect(edges('.nd-lift')).toEqual(placeOfLift());
  });

  test('is outside of the box that scrolls, at the side with room', async () => {
    const list = (
      <RowList label="Files">
        <Row id="row" onClick={nothing}>
          File
        </Row>
      </RowList>
    );
    const screen = await render(
      <div className="test-side">
        <ScrollArea label="Files">{list}</ScrollArea>
      </div>,
    );
    const first = await render(readerOfRow());
    await ready();
    expect(edges('.nd-reader')[0]).toBe((edges('.nd-scroll-area')[2] ?? 0) + 12);
    await first.unmount();
    await screen.rerender(
      <div className="test-side test-side-end">
        <ScrollArea label="Files">{list}</ScrollArea>
      </div>,
    );
    await render(readerOfRow());
    await ready();
    expect(edges('.nd-reader')[2]).toBe((edges('.nd-scroll-area')[0] ?? 0) - 12);
  });

  test('is below a row without room at a side, and above a button in a bar at the bottom', async () => {
    const screen = await render(
      <>
        <RowList label="Files">
          <Row id="row" onClick={nothing}>
            File
          </Row>
        </RowList>
        <footer className="test-bottom">
          <Button id="usage">Usage</Button>
        </footer>
      </>,
    );
    const first = await render(
      <Reader {...own} anchor={document.querySelector('#row')} title="File">
        Short
      </Reader>,
    );
    await ready();
    expect(edges('.nd-reader')[1]).toBe((edges('#row')[3] ?? 0) + 12);
    await first.unmount();
    await render(
      <Reader {...own} anchor={document.querySelector('#usage')} title="Usage">
        Short
      </Reader>,
    );
    await ready();
    expect(edges('.nd-reader')[3]).toBe((edges('#usage')[1] ?? 0) - 12);
    await screen.unmount();
  });

  test('is above an anchor at the bottom, with its natural height', async () => {
    const spot = { x: 700, y: 640, width: 200, height: 30 };
    const screen = await render(
      <Reader {...own} anchor={spot} title="File">
        Short
      </Reader>,
    );
    await ready();
    const [, top = 0, right, bottom] = edges('.nd-reader');
    // In the end half, the ends are level.
    expect([right, bottom]).toEqual([900, 628]);
    expect(bottom).toBeLessThan(top + 200);
    await screen.rerender(
      <Reader {...own} anchor={spot} title="File">
        {many}
      </Reader>,
    );
    await expect.poll(() => edges('.nd-reader')[1]).toBeLessThan(100);
    expect(edges('.nd-reader')[1]).toBeGreaterThanOrEqual(16);
    expect(edges('.nd-reader')[3]).toBe(628);
  });

  test('for a button, it is beside it if its height does not fit below or above', async () => {
    // 288 px above, 312 below, and room for 576 at the right.
    const first = await render(countOf('Short'));
    await ready();
    expect(edges('.nd-reader').slice(0, 2)).toEqual([40, 356]);
    // It grows, and stays below: it scrolls there.
    await first.rerender(countOf(many));
    await expect.poll(() => edges('.nd-reader')[3]).toBe(684);
    expect(edges('.nd-reader').slice(0, 2)).toEqual([40, 356]);
    await first.unmount();
    const second = await render(countOf(many));
    await ready();
    const [left, top = 0, right, bottom = 0] = edges('.nd-reader');
    expect([left, right]).toEqual([92, 668]);
    expect(bottom - top).toBe(560);
    expect([top, bottom]).toEqual([124, 684]);
    // It gets short, and stays beside the button.
    await second.rerender(countOf('Short'));
    await expect.poll(() => edges('.nd-reader').slice(0, 2)).toEqual([92, 316]);
    await second.unmount();
    // Without room for the full width, it is below, and has a height to read in.
    await page.viewport(660, 700);
    await render(countOf(many));
    await ready();
    expect([edges('.nd-reader')[1], edges('.nd-reader')[3]]).toEqual([332, 684]);
  });

  test('what only loads is not the content, so the place comes with the first words', async () => {
    const screen = await render(countOf(<Skeleton />));
    await ready();
    expect(edges('.nd-reader')[1]).toBe(356);
    await screen.rerender(countOf(many));
    await expect.poll(() => edges('.nd-reader')[0]).toBe(92);
  });

  test('without enough room at a side, it has a height to read in', async () => {
    await page.viewport(800, 700);
    await render(
      <Reader {...own} anchor={{ x: 100, y: 330, width: 200, height: 40 }} title="File">
        {many}
      </Reader>,
    );
    await ready();
    const [, top = 0, , bottom = 0] = edges('.nd-reader');
    expect(bottom - top).toBe(352);
    expect(bottom).toBeLessThanOrEqual(684);
  });

  test.each([
    ['paper', 'light'],
    ['transit', 'light'],
    ['transit', 'dark'],
  ] as const)(
    '%s %s: a lifted button has no box of its own, and its words can be read',
    async (look, scheme) => {
      setLook(look, scheme);
      const buttons = (
        <>
          <Button id="quiet" variant="quiet" aria-pressed>
            12 files
          </Button>
          <Button id="main" variant="primary">
            Go
          </Button>
        </>
      );
      await render(buttons);
      const looks = (selector: string): string[] => {
        const { backgroundColor, backgroundImage, boxShadow, color } = getComputedStyle(find(selector));
        return [backgroundColor, backgroundImage, boxShadow, color];
      };
      const [quiet, main] = [looks('#quiet'), looks('#main')];
      const first = await render(readerOf('#quiet'));
      await ready();
      const { borderTopColor: raised, borderTopWidth } = getComputedStyle(find('.nd-lift'));
      expect(borderTopWidth).toBe('2px');
      await expect.poll(() => looks('#quiet').slice(0, 3)).toEqual([raised, 'none', 'none']);
      expect(looks('#quiet')[3]).toBe(getComputedStyle(document.body).color);
      await first.unmount();
      await expect.poll(() => looks('#quiet')).toEqual(quiet);
      // The words of a main button need its color.
      await render(readerOf('#main'));
      await ready();
      expect(looks('#main')).toEqual(main);
    },
  );

  test('with `showAnchor={false}`, the shade covers the row', async () => {
    await render(<Files showAnchor={false} />);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    expect(document.querySelector('.nd-lift, [data-nd-lifted]')).toBeNull();
    expect(find('.nd-backdrop').style.clipPath).toBe('');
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

  test('a press on the lifted row closes it and does not open it again, and Escape gives the focus back', async () => {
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
    await render(
      <div dir="rtl">
        <Files long={false} />
      </div>,
    );
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    expect(edges('.nd-reader')[2]).toBe(Math.round(rowOf('two.txt').getBoundingClientRect().left - 12));
  });
});

/** A list in a window. The reader is a child of the window, or beside it in the application. */
function InWindow({
  inside,
  drawer,
  onChange = nothing,
}: {
  inside: boolean;
  drawer?: boolean;
  onChange?: Change;
}): ReactElement {
  const [open, setOpen] = useState(true);
  const [row, setRow] = useState<Element | null>(null);
  const reader = (
    <Reader
      open={row !== null}
      anchor={row}
      title="two.txt"
      onOpenChange={(next, details) => {
        onChange(next, details);
        setRow(null);
      }}
    >
      Short
    </Reader>
  );
  const parts = {
    open,
    onOpenChange: (next: boolean, details: OpenDetails) => {
      onChange(next, details);
      setOpen(next);
    },
    title: 'Files',
    className: 'test-holder',
    children: (
      <>
        <RowList label="Files">
          {['one.txt', 'two.txt', 'three.txt'].map((file) => (
            <Row key={file} onClick={(event) => setRow(event.currentTarget)}>
              {file}
            </Row>
          ))}
        </RowList>
        {inside ? reader : null}
      </>
    ),
  };
  return (
    <>
      {drawer ? <Drawer {...parts} /> : <Dialog {...parts} size="large" />}
      {inside ? null : reader}
    </>
  );
}

const read = async (): Promise<void> => {
  await ready('.test-holder');
  await page.getByRole('button', { name: 'two.txt' }).click();
  await ready('.nd-reader');
};

describe.each([
  ['a child of the window', true],
  ['beside the window', false],
])('a reader for a row in a window, as %s', (_, inside) => {
  test('stands beside the window, which has a shade over it, and the row is lifted', async () => {
    await page.viewport(1920, 900);
    await render(<InWindow inside={inside} />);
    await read();
    await expect.poll(() => edges('.nd-reader')[0]).toBe((edges('.test-holder')[2] ?? 0) + 12);
    expect(edges('.nd-reader')[1]).toBe(Math.round(rowOf('two.txt').getBoundingClientRect().top));
    expect(edges('.nd-reader')[2]).toBeLessThanOrEqual(1904);
    await expect.poll(shades).toBe(2);
    expect(find('.nd-lift')).toBeInstanceOf(HTMLElement);
    // The shade of the reader is open at the row.
    const { left, top } = rowOf('two.txt').getBoundingClientRect();
    const seen = document.elementsFromPoint(left + 40, top + 8);
    expect(seen.filter((element) => element.matches('.nd-backdrop'))).toHaveLength(1);
    await expectNoFaults();
  });

  test('stands at the free side of a drawer, and below the row without room', async () => {
    const screen = await render(<InWindow inside={inside} drawer />);
    await read();
    await expect.poll(() => edges('.nd-reader')[2]).toBe((edges('.test-holder')[0] ?? 0) - 12);
    await expect.poll(shades).toBe(2);
    await screen.unmount();
    await render(<InWindow inside={inside} />);
    await read();
    await expect
      .poll(() => edges('.nd-reader')[1])
      .toBe(Math.round(rowOf('two.txt').getBoundingClientRect().bottom + 12));
  });

  test('Escape and a press on the window close only the reader, and the row has the focus again', async () => {
    const change = vi.fn<Change>();
    await render(<InWindow inside={inside} onChange={change} />);
    await read();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.querySelector('.nd-reader')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'two.txt' })).toHaveFocus();
    await read();
    const [left = 0, top = 0] = edges('.test-holder');
    await userEvent.click(document.documentElement, { position: { x: left + 6, y: top + 6 } });
    await expect.poll(() => document.querySelector('.nd-reader')).toBeNull();
    await expect.element(page.getByRole('button', { name: 'two.txt' })).toHaveFocus();
    expect(document.querySelector('.test-holder')).not.toBeNull();
    expect(reasons(change)).toEqual(['escape', 'outside']);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.querySelector('.test-holder')).toBeNull();
  });

  test('on a phone, it is a sheet over the window with a shade between them', async () => {
    await page.viewport(390, 700);
    await render(<InWindow inside={inside} />);
    await read();
    await expect
      .poll(() => {
        const [left, , right, bottom] = edges('.nd-reader');
        return [left, right, bottom];
      })
      .toEqual([0, 390, 700]);
    await expect.poll(shades).toBe(2);
    expect(document.querySelector('.nd-lift')).toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => document.querySelector('.nd-reader')).toBeNull();
    await expect.poll(shades).toBe(1);
  });
});

const windowsOver = (question: boolean, dialog: boolean): ReactElement => (
  <>
    <Drawer {...own} title="Files">
      <Dialog {...own} open={dialog} title="Rename">
        Text
      </Dialog>
    </Drawer>
    <ConfirmDialog
      {...own}
      open={question}
      anchor={null}
      title="Leave now?"
      confirmLabel="Leave"
      onConfirm={nothing}
    />
  </>
);
const opacities = (): string[] =>
  [...document.querySelectorAll('.nd-backdrop')].map((dim) => getComputedStyle(dim).opacity);

test('each window has a shade for all that is below it, and no shade changes with the next window', async () => {
  // Slow, so that a change of a shade would show.
  document.documentElement.style.setProperty('--nd-fast', '100ms');
  onTestFinished(() => void document.documentElement.style.removeProperty('--nd-fast'));
  const screen = await render(windowsOver(false, false));
  await ready();
  await expect.poll(opacities).toEqual(['1']);
  const lowest: string[] = [];
  let watch = true;
  const look = (): void => {
    lowest.push(opacities()[0] ?? '');
    if (watch) requestAnimationFrame(look);
  };
  look();
  await screen.rerender(windowsOver(false, true));
  await expect.poll(opacities).toEqual(['1', '1']);
  await screen.rerender(windowsOver(true, true));
  await expect.poll(opacities).toEqual(['1', '1', '1']);
  await screen.rerender(windowsOver(false, true));
  await expect.poll(opacities).toEqual(['1', '1']);
  await screen.rerender(windowsOver(false, false));
  await expect.poll(opacities).toEqual(['1']);
  watch = false;
  expect(new Set(lowest)).toEqual(new Set(['1']));
});

describe('Dialog with a search', () => {
  const search = (
    <Dialog {...own} aria-label="Documents" search={<SearchInput label="Search" id="search" />}>
      <RowList label="Documents">
        <Row id="row" onClick={nothing}>
          report.pdf
        </Row>
      </RowList>
    </Dialog>
  );

  test('the field is a line of the window, without a box, and the text cursor shows the focus', async () => {
    await render(search);
    const field = find('#search');
    await expect.poll(() => document.activeElement).toBe(field);
    const { backgroundColor, boxShadow, outlineStyle } = getComputedStyle(field);
    expect([backgroundColor, boxShadow, outlineStyle]).toEqual(['rgba(0, 0, 0, 0)', 'none', 'none']);
    const [left = 0, , right = 0] = edges('.nd-modal');
    const line = edges('.nd-dialog-search');
    expect([line[0], line[2]]).toEqual([left + 1, right - 1]);
    // The icon and the text of a row start at the same place.
    expect(edges('.nd-dialog-search .nd-icon')[0]).toBe(left + 15);
    expect(edges('#row .nd-row-title')[0]).toBe(left + 15);
    await expectNoFaults();
  });

  test('the button that closes it is there only for a finger', async () => {
    await render(search);
    await ready();
    const button = find('.nd-dialog-search > .nd-button');
    const mouse = matchMedia('(hover: hover) and (pointer: fine)').matches;
    expect(getComputedStyle(button).display === 'none').toBe(mouse);
    // The dialog does not show a second one.
    expect(document.querySelectorAll('.nd-dialog-search > .nd-button, .nd-modal-close')).toHaveLength(1);
    // The field can have a cross that clears it, so this one is a word.
    expect(button.textContent).toBe('Close');
    expect(button.querySelector('svg')).toBeNull();
  });
});

const rowsOf = (count: number): ReactElement => (
  <RowList label="Results">
    {Array.from({ length: count }, (_, at) => (
      <Row key={at} onClick={nothing}>
        Row {at}
      </Row>
    ))}
  </RowList>
);
const choicesOf = (count: number) =>
  Array.from({ length: count }, (_, at) => ({ value: String(at), label: `Row ${String(at)}` }));

describe('the three windows with a search', () => {
  const searchWindows: [string, (count: number) => ReactElement][] = [
    [
      'Dialog',
      (count) => (
        <Dialog {...own} aria-label="Search" search={<SearchInput label="Search" />}>
          {rowsOf(count)}
        </Dialog>
      ),
    ],
    [
      'SearchDialog',
      (count) => (
        <SearchDialog
          {...own}
          label="Search"
          query=""
          onQueryChange={nothing}
          onTake={nothing}
          options={choicesOf(count)}
        />
      ),
    ],
    [
      'CommandPalette',
      (count) => (
        <CommandPalette
          {...own}
          label="Search"
          options={choicesOf(count).map(({ value, label }) => ({ id: value, label, run: nothing }))}
        />
      ),
    ],
  ];

  test.each(searchWindows)(
    '%s: the field has one place, and the height comes from the content',
    async (_, windowWith) => {
      await page.viewport(1200, 1000);
      const screen = await render(windowWith(4));
      await ready();
      // The movement of the opening ends.
      await expect.poll(() => edges('.nd-modal').slice(0, 3)).toEqual([300, 96, 900]);
      const field = find('.nd-modal input').getBoundingClientRect();
      expect([field.top, field.height]).toEqual([97, 48]);
      expect(edges('.nd-modal .nd-icon')[0]).toBe(315);
      const height = (): number => find('.nd-modal').getBoundingClientRect().height;
      expect(height()).toBeLessThan(230);
      for (const count of [0, 1, 80, 2]) {
        await screen.rerender(windowWith(count));
        expect(find('.nd-modal input').getBoundingClientRect().toJSON()).toEqual(field.toJSON());
        if (count === 80) expect(height()).toBe(640);
        else expect(height()).toBeLessThan(200);
      }
      // A low window leaves 80% of its height.
      await screen.rerender(windowWith(80));
      await page.viewport(1200, 600);
      await expect.poll(() => edges('.nd-modal')).toEqual([300, 72, 900, 552]);
      await expectNoFaults();
    },
  );
});

describe('Dialog with a search and its own keys', () => {
  test('the box that scrolls has the ref and the handlers of the application', async () => {
    const box = createRef<HTMLDivElement>();
    const key = vi.fn<(key: string) => void>();
    const click = vi.fn<() => void>();
    await render(
      <Dialog
        {...own}
        aria-label="Search"
        search={<SearchInput label="Search" />}
        results={{
          ref: box,
          id: 'results',
          onKeyDown: (event) => key(event.key),
          onClick: click,
        }}
        hints={[
          { keys: '↑ ↓', label: 'Move' },
          { keys: 'Enter', label: 'Open' },
        ]}
      >
        {rowsOf(60)}
      </Dialog>,
    );
    await ready();
    expect(box.current?.id).toBe('results');
    expect(box.current?.scrollHeight).toBeGreaterThan(box.current?.clientHeight ?? 0);
    // The soft edge and the place of a row are still there.
    await expect.poll(() => find('.nd-dialog-found').hasAttribute('data-below')).toBe(true);
    const rows = [...(box.current?.querySelectorAll('button') ?? [])];
    rows[40]?.focus();
    await expect.poll(() => find('.nd-dialog-found').hasAttribute('data-above')).toBe(true);
    await userEvent.keyboard('{ArrowDown}');
    expect(key).toHaveBeenCalledExactlyOnceWith('ArrowDown');
    await userEvent.click(rows[40] ?? document.body);
    expect(click).toHaveBeenCalledOnce();
    expect([...document.querySelectorAll('.nd-dialog-foot kbd')].map((one) => one.textContent)).toEqual([
      '↑',
      '↓',
      'Enter',
    ]);
    expect(find('.nd-dialog-foot').textContent).toBe('↑ ↓ MoveEnter Open');
    // The keys stand at the bottom, but not on a phone.
    expect(edges('.nd-dialog-foot')[3]).toBe((edges('.nd-modal')[3] ?? 0) - 1);
    await expectNoFaults();
    await page.viewport(390, 700);
    await expect.poll(() => getComputedStyle(find('.nd-dialog-foot')).display).toBe('none');
    // On a phone, it stands at the top and not on the keyboard, and it takes only the room that it needs.
    await expect.poll(() => edges('.nd-modal')).toEqual([8, 8, 382, 692]);
    const close = keyboard(380);
    await expect.poll(() => edges('.nd-modal')).toEqual([8, 8, 382, 372]);
    close();
  });

  test('on a phone, a long filter leaves enough of the line for the words', async () => {
    await page.viewport(390, 700);
    await render(
      <Dialog
        {...own}
        aria-label="Search"
        search={
          <SearchInput
            label="Search"
            filter={<SearchFilter label={'A long name of a project '.repeat(4)} onRemove={nothing} />}
          />
        }
      />,
    );
    await ready();
    const { width } = find('.nd-search').getBoundingClientRect();
    expect(find('.nd-search input').getBoundingClientRect().width).toBeGreaterThan(width * 0.45);
    expect(find('.nd-search').scrollWidth).toBeLessThanOrEqual(find('.nd-search').clientWidth);
  });

  test('with a filter, the words still get the focus first', async () => {
    const remove = vi.fn<() => void>();
    await render(
      <Dialog
        {...own}
        aria-label="Search"
        search={<SearchInput label="Search" filter={<SearchFilter label="Website" onRemove={remove} />} />}
      >
        {rowsOf(2)}
      </Dialog>,
    );
    const field = find('.nd-modal input');
    await expect.poll(() => document.activeElement).toBe(field);
    expect(getComputedStyle(find('.nd-search')).outlineStyle).toBe('none');
    expect(field.getBoundingClientRect().height).toBe(48);
    await expectNoFaults();
    await page.getByRole('button', { name: 'Remove filter: Website' }).click();
    expect(remove).toHaveBeenCalledOnce();
    expect(document.activeElement).toBe(field);
  });
});

/** How dark the page behind a window is, from 0 to 1. */
const dark = async (dialog: ReactElement): Promise<number> => {
  const screen = await render(dialog);
  await ready();
  const { backgroundColor } = getComputedStyle(find('.nd-backdrop'));
  await screen.unmount();
  return Number.parseFloat(/[\d.]+(?=\)$)/.exec(backgroundColor)?.[0] ?? '1');
};

test('a picture has a darker page behind it than a form, also in a `Dialog`', async () => {
  const normal = await dark(<Dialog {...own} title="Plan" />);
  expect(await dark(<Dialog {...own} title="Plan" shade="strong" />)).toBeGreaterThan(normal * 1.5);
  expect(
    await dark(
      <Dialog {...own} header={false} aria-label="Plan" shade="strong">
        {(close) => close}
      </Dialog>,
    ),
  ).toBeGreaterThan(normal * 1.5);
});

test('words in a line are lifted as low as their line, and the frame touches no words beside them', async () => {
  const style = 'padding: 0; border: 0; background: none; font: 13px/18px sans-serif; min-height: 28px';
  await render(
    <p>
      <span id="before">·</span>
      <button
        id="words"
        type="button"
        ref={(element) => element?.setAttribute('style', `${style}; margin: 0 4px`)}
      >
        2 files
      </button>
    </p>,
  );
  find('#before').parentElement?.setAttribute('style', 'display: flex; align-items: center');
  const { left, top, right, bottom } = find('#words').getBoundingClientRect();
  await render(readerOf('#words'));
  await ready();
  const middle = (top + bottom) / 2;
  const frame = find('.nd-lift').getBoundingClientRect();
  expect(frame.top).toBeCloseTo(middle - 9 - 2, 0);
  expect(frame.bottom).toBeCloseTo(middle + 9 + 2, 0);
  expect(frame.left).toBeLessThan(left);
  expect(frame.left - find('#before').getBoundingClientRect().right).toBeGreaterThanOrEqual(1.5);
  expect(frame.right).toBeCloseTo(right + 4, 0);
});

test('the lifted row gets its light back together with the page', async () => {
  document.documentElement.style.setProperty('--nd-fast', '300ms');
  onTestFinished(() => void document.documentElement.style.removeProperty('--nd-fast'));
  await render(<Files />);
  await page.getByRole('button', { name: 'two.txt' }).click();
  await ready();
  await still();
  const seen: [number, number][] = [];
  const look = (): void => {
    const [dim, frame] = [document.querySelector('.nd-backdrop'), document.querySelector('.nd-lift')];
    if (!dim) return;
    // Without the frame, the row has all of its light.
    seen.push([
      Number(getComputedStyle(dim).opacity),
      frame ? Number(getComputedStyle(frame, '::after').opacity) : 0,
    ]);
    requestAnimationFrame(look);
  };
  await userEvent.keyboard('{Escape}');
  look();
  await expect.poll(() => document.querySelector('.nd-backdrop, .nd-lift')).toBeNull();
  expect(seen.length).toBeGreaterThan(3);
  // TRAP: `getComputedStyle` of WebKit takes the time of now and not of the picture. If the movement of `::after` ends between
  // the two values above, it gives a value from the start of the movement. No picture shows it, so the last ones do not count.
  for (const [dim, row] of seen.filter(([left]) => left > 0.02))
    expect(Math.abs(dim - row), JSON.stringify(seen)).toBeLessThan(0.15);
});

/** The gray value of a point in the picture that a person sees. */
async function grays(points: readonly (readonly [number, number])[]): Promise<number[]> {
  const bytes = Uint8Array.from(atob(await page.screenshot({ save: false })), (sign) => sign.charCodeAt(0));
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = Object.assign(document.createElement('canvas'), {
    width: picture.width,
    height: picture.height,
  });
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.drawImage(picture, 0, 0);
  const scale = picture.width / document.documentElement.clientWidth;
  return points.map(([x, y]) => {
    const [red = 0, green = 0, blue = 0] = context.getImageData(x * scale, y * scale, 1, 1).data;
    return Math.round((red + green + blue) / 3);
  });
}

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('what a person sees: %s %s', (look, scheme) => {
  beforeEach(() => setLook(look, scheme));

  test('the page is below a lifted row, and the row is below the window', async () => {
    await render(<Files />);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    await still();
    const row = rowOf('two.txt').getBoundingClientRect();
    const reader = find('.nd-reader').getBoundingClientRect();
    const [behind = 0, lifted = 0, above = 0] = await grays([
      [5, 690],
      [row.right - 6, row.top + 6],
      [reader.left + 8, reader.top + 8],
    ]);
    // About in the middle of the two
    const part = (lifted - behind) / (above - behind);
    expect(part, `${String(behind)}, ${String(lifted)}, ${String(above)}`).toBeGreaterThan(0.35);
    expect(part).toBeLessThan(0.75);
  });

  test('with two windows, the page is below the lower window, its lifted row and the upper window', async () => {
    await page.viewport(1000, 700);
    await render(<InWindow inside />);
    await read();
    await still();
    const row = rowOf('two.txt').getBoundingClientRect();
    const reader = find('.nd-reader').getBoundingClientRect();
    const [left = 0, top = 0] = edges('.test-holder');
    const all = await grays([
      [5, 690],
      [left + 10, top + 14],
      [row.right - 6, row.top + 6],
      [reader.left + 8, reader.top + 8],
    ]);
    const rises = all.slice(1).map((gray, index) => gray - (all[index] ?? 0));
    expect(Math.min(...rises), all.join(', ')).toBeGreaterThanOrEqual(4);
  });

  test('the quiet words and the tones on a lifted row can be read', async () => {
    await render(<Files />);
    await page.getByRole('button', { name: 'two.txt' }).click();
    await ready();
    const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const part = document.createElement('i');
    rowOf('two.txt').append(part);
    /** The color below its part of the shade. */
    const shown = (color: string): number[] => {
      if (!canvas) return [];
      for (const paint of [color, 'var(--nd-lift-shade)']) {
        part.style.color = paint;
        canvas.fillStyle = getComputedStyle(part).color;
        canvas.fillRect(0, 0, 1, 1);
      }
      return Array.from(canvas.getImageData(0, 0, 1, 1).data).slice(0, 3);
    };
    const light = (color: string): number => {
      const [red = 0, green = 0, blue = 0] = shown(color).map((value) => {
        const share = value / 255;
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
      });
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
    };
    const back = light('var(--nd-reader)');
    for (const name of [
      'ink',
      'text',
      'dim',
      'info-text',
      'success-text',
      'warning-text',
      'attention-text',
      'danger-text',
    ]) {
      const front = light(`var(--nd-${name})`);
      const contrast = (Math.max(front, back) + 0.05) / (Math.min(front, back) + 0.05);
      expect(contrast, name).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe('SearchDialog', () => {
  test('the keys are the last line, below the foot', async () => {
    await render(
      <SearchDialog
        {...own}
        label="Search"
        query=""
        onQueryChange={nothing}
        options={[{ value: 'a', label: 'One' }]}
        onTake={nothing}
        hints={[{ keys: 'Enter', label: 'Open' }]}
        foot="All results"
      />,
    );
    await ready();
    const [foot, keys] = [page.getByText('All results'), page.getByText('Enter Open')].map((line) =>
      line.element().getBoundingClientRect(),
    );
    expect(keys?.top).toBeGreaterThanOrEqual(foot?.bottom ?? Number.NaN);
    await expectNoFaults();
  });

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
