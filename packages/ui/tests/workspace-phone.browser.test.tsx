// The edges and the keyboard of a phone. No browser of these tests has them, so the tests give the numbers.
import { Profiler, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, ContextMenu, Count, MenuItem, RailButton, Workspace } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import { still, type Screen } from './workspace-tools.ts';
import './workspace-inside.css';

const root = document.documentElement;
const space = { top: 47, right: 13, bottom: 34, left: 21 };

beforeEach(() => {
  setLook('paper', 'light');
  localStorage.clear();
});

afterEach(async () => {
  for (const side of Object.keys(space)) root.style.removeProperty(`--nd-safe-${side}`);
  root.removeAttribute('dir');
  vi.restoreAllMocks();
  await page.viewport(1024, 768);
});

function useEdges(): void {
  for (const [side, size] of Object.entries(space))
    root.style.setProperty(`--nd-safe-${side}`, `${String(size)}px`);
}

const lines = Array.from({ length: 60 }, (_, index) => <p key={index}>Line {index}</p>);

interface PhoneProps {
  /** The panel belongs to a second workspace in the content. */
  inner?: boolean;
  sideOpen?: boolean;
  open?: boolean;
  bottom?: boolean;
  onRender?: () => void;
}

function Phone({
  inner = false,
  sideOpen = true,
  open: first = false,
  bottom = false,
  onRender,
}: PhoneProps): ReactElement {
  const [open, setOpen] = useState(first);
  const parts = {
    panel: {
      id: 'notes',
      label: 'Notes',
      open,
      onOpenChange: setOpen,
      header: false,
      content: (
        <>
          <Button onClick={() => setOpen(false)}>Close the notes</Button>
          {lines}
          <input aria-label="Note" />
        </>
      ),
    },
    ...(bottom ? { bottom: { label: 'Output', content: <p>Last line</p> } } : {}),
  };
  const content = (
    <>
      <div className="test-head">
        <RailButton label="Folders" />
        <Button onClick={() => setOpen(true)}>Open the notes</Button>
      </div>
      {lines}
      <input aria-label="Answer" />
    </>
  );
  const frame = (
    <Workspace
      sidebar={{
        label: 'Folders',
        defaultOpen: sideOpen,
        rail: <RailButton />,
        content: (
          <>
            <Button>Inbox</Button>
            {lines}
          </>
        ),
      }}
      {...(inner ? {} : parts)}
    >
      {inner ? <Workspace {...parts}>{content}</Workspace> : content}
    </Workspace>
  );
  return (
    <Profiler id="phone" onRender={onRender ?? ignore}>
      {frame}
    </Profiler>
  );
}

function ignore(): void {
  // Nobody counts.
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
}
/** Left, top, right and bottom. */
function edges(target: string | Element): number[] {
  const element = typeof target === 'string' ? find(target) : target;
  const { left, top, right, bottom } = element.getBoundingClientRect();
  return [left, top, right, bottom].map(Math.round);
}
const press = (screen: Screen, name: string): Promise<void> =>
  screen.getByRole('button', { name, exact: true }).click();

describe('the edges of a phone', () => {
  test('a frame without edges has no space at all', async () => {
    await page.viewport(390, 800);
    await render(<Phone />);
    expect(edges('.nd-workspace-main')).toEqual([0, 0, 390, 800]);
    expect(getComputedStyle(find('.nd-workspace-column')).padding).toBe('0px');
  });

  test.each([false, true])('the content stands inside of them, with an inner one: %s', async (inner) => {
    useEdges();
    await page.viewport(390, 800);
    const screen = await render(<Phone inner={inner} bottom />);
    // The edges count one time, and the surfaces go to the end of the window.
    expect(edges('.nd-workspace')).toEqual([0, 0, 390, 800]);
    const [left, top] = edges(screen.getByRole('button', { name: 'Folders' }).element());
    expect(left).toBe(21);
    expect(top).toBe(47);
    expect(edges('.nd-workspace-main')[2]).toBe(390 - 13);
    const output = screen.getByRole('region', { name: 'Output' }).element();
    if (!inner) expect(edges(output)[3]).toBe(800);
    expect(edges(output.querySelector('.nd-workspace-scroll') ?? output)[3]).toBe(800 - 34);
  });

  test.each([
    ['full', 390, false],
    ['full', 390, true],
    ['sheet', 1000, false],
    ['sheet', 1000, true],
  ])('a panel as %s at %i px has them, in an inner one: %s', async (_, width, inner) => {
    useEdges();
    await page.viewport(width, 800);
    const screen = await render(<Phone inner={inner} />);
    await press(screen, 'Open the notes');
    await still();
    const [left, top, right, bottom] = edges('.nd-workspace-panel');
    expect([top, right, bottom]).toEqual([0, width, 800]);
    expect(left).toBe(width === 390 ? 0 : width - 440 - 13);
    const [inLeft, inTop, inRight, inBottom] = edges('#notes');
    expect([inTop, inRight, inBottom]).toEqual([47, width - 13, 800 - 34]);
    expect(inLeft).toBe(width === 390 ? 21 : left);
  });

  test.each(['ltr', 'rtl'])('the modal sidebar has them: %s', async (dir) => {
    useEdges();
    root.dir = dir;
    await page.viewport(390, 800);
    const screen = await render(<Phone />);
    await press(screen, 'Folders');
    await still();
    const wide = dir === 'ltr' ? 320 + 21 : 320 + 13;
    const [left, top, right, bottom] = edges('.nd-workspace-sidebar');
    expect([left, top, right, bottom]).toEqual(dir === 'ltr' ? [0, 0, wide, 800] : [390 - wide, 0, 390, 800]);
    const inside = edges('.nd-workspace-sidebar > .nd-workspace-scroll');
    expect(inside).toEqual(dir === 'ltr' ? [21, 47, wide, 766] : [390 - wide, 47, 377, 766]);
    // The scrim starts where the sidebar ends.
    expect(edges('.nd-workspace-scrim')).toEqual(
      dir === 'ltr' ? [wide, 0, 390, 800] : [0, 0, 390 - wide, 800],
    );
  });

  test('beside the content, the surface of the sidebar goes to the edge', async () => {
    useEdges();
    // The edge of a large phone is wider than the rail.
    root.style.setProperty('--nd-safe-left', '60px');
    await page.viewport(900, 400);
    await render(<Phone />);
    expect(edges('.nd-workspace-side').slice(0, 3)).toEqual([60, 0, 108]);
    // The shadows go from 0 to 48 and from 30 to 78, so there is no line between them and the rail.
    const shadows = getComputedStyle(find('.nd-workspace-side')).boxShadow;
    expect([...shadows.matchAll(/(-?\d+)px 0px 0px/g)].map(([, by]) => Number(by))).toEqual([-30, -60]);
    expect(edges('.nd-workspace-rail > button')[1]).toBe(47 + 8);
  });

  test('a panel that covers an outer workspace has them', async () => {
    useEdges();
    await page.viewport(1500, 800);
    await render(
      <Workspace sidebar={{ label: 'Folders', content: 'Inbox' }}>
        <Workspace
          panel={{
            id: 'a',
            label: 'Notes',
            open: true,
            expanded: true,
            onOpenChange: ignore,
            content: 'Text',
          }}
        />
      </Workspace>,
    );
    expect(edges('.nd-workspace-panel')).toEqual([0, 0, 1500, 800]);
    expect(edges('.nd-workspace-head').slice(0, 3)).toEqual([21, 47, 1487]);
  });
});

/** A phone opens its keyboard, and moves the page to show the field. */
function keyboard(
  height: number,
  { top = 0, page: at, scale = 1 }: { top?: number; page?: number; scale?: number } = {},
): void {
  const view = window.visualViewport;
  if (!view) throw new Error('no visual viewport');
  for (const [name, value] of Object.entries({ height, offsetTop: top, pageTop: at ?? top, scale }))
    Object.defineProperty(view, name, { configurable: true, value });
  view.dispatchEvent(new Event('resize'));
}
function closeKeyboard(): void {
  const view = window.visualViewport;
  if (!view) return;
  for (const name of ['height', 'offsetTop', 'pageTop', 'scale']) Reflect.deleteProperty(view, name);
  view.dispatchEvent(new Event('resize'));
}

describe('the keyboard of a phone', () => {
  beforeEach(() => page.viewport(390, 800));
  afterEach(closeKeyboard);

  test.each([false, true])(
    'the frame has the part that the user sees, with an inner one: %s',
    async (inner) => {
      useEdges();
      const draws = vi.fn();
      const screen = await render(<Phone inner={inner} onRender={draws} />);
      const answer = screen.getByRole('textbox', { name: 'Answer' }).element();
      if (answer instanceof HTMLElement) answer.focus({ preventScroll: true });
      draws.mockClear();
      keyboard(420, { top: 90 });
      expect(edges('.nd-workspace')).toEqual([0, 90, 390, 510]);
      // The keyboard covers the round corners.
      expect(edges('.nd-workspace-main')[3]).toBe(510);
      // The field is in view.
      const [, top = 0, , bottom = 0] = edges(answer);
      expect(top).toBeGreaterThanOrEqual(90);
      expect(bottom).toBeLessThanOrEqual(510);
      keyboard(380, { top: 60 });
      expect(edges('.nd-workspace')).toEqual([0, 60, 390, 440]);
      closeKeyboard();
      expect(edges('.nd-workspace')).toEqual([0, 0, 390, 800]);
      expect(draws).not.toHaveBeenCalled();
      expect(find('.nd-workspace').getAttribute('style')).toBeFalsy();
    },
  );

  test.each([false, true])('a panel above the page stands on it, in an inner one: %s', async (inner) => {
    useEdges();
    const screen = await render(<Phone inner={inner} />);
    await press(screen, 'Open the notes');
    await still();
    keyboard(420, { top: 50 });
    expect(edges('.nd-workspace-panel')).toEqual([0, 50, 390, 470]);
    expect(edges('#notes')[3]).toBe(470);
    closeKeyboard();
    expect(edges('.nd-workspace-panel')).toEqual([0, 0, 390, 800]);
  });

  test('the modal sidebar stands on it', async () => {
    const screen = await render(<Phone />);
    await press(screen, 'Folders');
    await still();
    keyboard(420, { top: 50 });
    expect(edges('.nd-workspace-sidebar')).toEqual([0, 50, 320, 470]);
  });

  test('the page goes back to its top', async () => {
    const scroll = vi.spyOn(window, 'scrollTo');
    await render(<Phone />);
    keyboard(420, { page: 120 });
    expect(edges('.nd-workspace')).toEqual([0, 120, 390, 540]);
    vi.spyOn(window, 'scrollY', 'get').mockReturnValue(120);
    closeKeyboard();
    expect(scroll).toHaveBeenCalledExactlyOnceWith(0, 0);
  });

  test('two fingers change nothing', async () => {
    const scroll = vi.spyOn(window, 'scrollTo');
    await render(<Phone />);
    keyboard(400, { scale: 2, top: 100 });
    expect(edges('.nd-workspace')).toEqual([0, 0, 390, 800]);
    expect(find('.nd-workspace').hasAttribute('data-keyboard')).toBe(false);
    // Also while the keyboard is open.
    keyboard(420);
    keyboard(210, { scale: 2, top: 100 });
    expect(edges('.nd-workspace')).toEqual([0, 0, 390, 420]);
    closeKeyboard();
    expect(scroll).not.toHaveBeenCalled();
  });

  test('a bar above the frame, and a frame in a longer page', async () => {
    const screen = await render(
      <div className="test-below-bar">
        <header>Harbor</header>
        <Phone />
      </div>,
    );
    expect(edges('.nd-workspace')).toEqual([0, 50, 390, 800]);
    keyboard(420);
    expect(edges('.nd-workspace')).toEqual([0, 50, 390, 420]);
    keyboard(420, { page: 200 });
    expect(edges('.nd-workspace')).toEqual([0, 200, 390, 620]);
    closeKeyboard();
    await screen.unmount();
    await render(
      <div className="test-small-frame">
        <Phone />
      </div>,
    );
    const before = edges('.nd-workspace');
    keyboard(420);
    expect(edges('.nd-workspace')).toEqual(before);
  });

  test('a frame that comes while the keyboard is open knows it', async () => {
    const first = await render(<Phone />);
    keyboard(420);
    await first.unmount();
    await render(<Phone />);
    expect(edges('.nd-workspace')).toEqual([0, 0, 390, 420]);
    closeKeyboard();
    expect(edges('.nd-workspace')).toEqual([0, 0, 390, 800]);
  });

  test('without a keyboard, typing and scrolling reach no code of the frame', async () => {
    const view = window.visualViewport;
    if (!view) throw new Error('no visual viewport');
    const first = await render(<Phone />);
    await first.unmount();
    const onView = vi.spyOn(view, 'addEventListener');
    const onWindow = vi.spyOn(window, 'addEventListener');
    const draws = vi.fn();
    const screen = await render(<Phone inner onRender={draws} />);
    // The page has one listener, and the first frame of it adds this.
    expect(onView).not.toHaveBeenCalled();
    expect(onWindow.mock.calls.filter(([type]) => type === 'scroll' || type === 'input')).toEqual([]);
    const style = vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty');
    // The frame knows that it is visible after the first picture.
    await still();
    draws.mockClear();
    await screen.getByRole('textbox', { name: 'Answer' }).fill('Some text');
    for (const part of document.querySelectorAll('.nd-workspace-main')) part.scrollTop = 100;
    await new Promise((done) => setTimeout(done, 50));
    expect(draws).not.toHaveBeenCalled();
    // The mark of a bar is not a part of the frame.
    expect(style.mock.calls.filter(([name]) => !/^--nd-(?:scroll-at|bar-color)$/.test(name))).toEqual([]);
  });
});

test('the content takes the focus of a script without a ring, and a press in it is no focus', async () => {
  await page.viewport(1600, 800);
  const change = vi.fn();
  const screen = await render(
    <Workspace panel={{ id: 'a', label: 'Notes', open: true, onOpenChange: change, content: 'Text' }}>
      <p>Empty</p>
      <Workspace>Inner</Workspace>
    </Workspace>,
  );
  const main = find('main');
  await userEvent.keyboard('{Tab}');
  main.focus();
  expect(document.activeElement).toBe(main);
  expect(getComputedStyle(main).outlineStyle).toBe('none');
  expect(document.querySelectorAll('.nd-workspace-main[tabindex]')).toHaveLength(1);
  // The person is in the content, so the Escape key does not close the panel beside it.
  main.blur();
  await userEvent.click(main, { position: { x: 300, y: 600 } });
  expect(document.activeElement).toBe(main);
  await userEvent.keyboard('{Escape}');
  expect(change).not.toHaveBeenCalled();
  await screen.unmount();
});

describe('a rail button with a picture', () => {
  const picture = (
    <svg viewBox="0 0 24 24" data-mark="">
      <circle cx="12" cy="12" r="11" />
    </svg>
  );

  test('opens and closes the sidebar, with a number and a menu', async () => {
    await page.viewport(1300, 800);
    const logo = (
      <ContextMenu
        trigger={
          <Count count={120} label={false}>
            <RailButton size="large" label="Harbor, 120 new">
              {picture}
            </RailButton>
          </Count>
        }
      >
        <MenuItem>Settings</MenuItem>
      </ContextMenu>
    );
    const screen = await render(
      <Workspace
        sidebar={{ label: 'Folders', rail: logo, content: <div className="test-head">{logo}</div> }}
      />,
    );
    const button = screen.getByRole('button', { name: 'Harbor, 120 new' });
    const own = button.element().querySelector('svg');
    expect(own?.hasAttribute('data-mark')).toBe(true);
    expect(own?.getBoundingClientRect().width).toBe(24);
    expect(button.element().getBoundingClientRect().width).toBe(32);
    await button.click();
    await still();
    const rail = find('.nd-workspace-rail');
    expect(rail.contains(document.activeElement)).toBe(true);
    // The rail scrolls, so it cuts what goes out of it. The mark has a ring of 2 px.
    const [left = 0, top = 0, right = 0] = edges('.nd-workspace-rail .nd-count-mark');
    const [railLeft = 0, railTop = 0] = edges(rail);
    expect(left).toBeGreaterThanOrEqual(railLeft + 2);
    expect(top).toBeGreaterThanOrEqual(railTop + 2);
    expect(right).toBeLessThanOrEqual(railLeft + rail.clientWidth - 1);
    expect(rail.scrollWidth).toBe(rail.clientWidth);
    await expectNoFaults();
    await userEvent.keyboard('{Enter}');
    expect(find('.nd-workspace-sidebar').contains(document.activeElement)).toBe(true);
    await screen.getByRole('button', { name: 'Harbor, 120 new' }).click({ button: 'right' });
    await expect.element(screen.getByRole('menuitem', { name: 'Settings' })).toBeVisible();
    onTestFinished(() => userEvent.keyboard('{Escape}'));
  });

  test.each([
    ['tiny', 24, 14],
    ['small', 28, 16],
    ['medium', 32, 16],
    ['large', 32, 24],
  ] as const)('has the size %s', async (size, box, icon) => {
    await page.viewport(1300, 800);
    await render(
      <Workspace sidebar={{ label: 'Folders', content: <RailButton size={size}>{picture}</RailButton> }} />,
    );
    expect(find('.nd-rail-button').getBoundingClientRect().width).toBe(box);
    expect(find('.nd-rail-button > svg').getBoundingClientRect().width).toBe(icon);
  });
});

const width = (name: string): number =>
  Math.round(find(`.nd-workspace-${name}`).getBoundingClientRect().width);

describe('the first size', () => {
  const sized = (
    <Workspace
      storageKey="mail"
      sidebar={{ label: 'Folders', content: 'Inbox', defaultSize: 400 }}
      panel={{ id: 'a', label: 'Notes', open: true, onOpenChange: ignore, content: 'Text', defaultSize: 500 }}
      bottom={{ label: 'Output', content: 'Lines', defaultSize: 200 }}
    />
  );

  test('is for a user who did not choose one, and stores nothing', async () => {
    await page.viewport(1600, 800);
    await render(sized);
    expect(width('side')).toBe(400);
    expect(width('panel')).toBe(500);
    expect(find('.nd-workspace-bottom').getBoundingClientRect().height).toBe(200);
    expect(localStorage.length).toBe(0);
  });

  test('the names in the storage are a promise', async () => {
    await page.viewport(1600, 800);
    localStorage.setItem('mail:sidebar', '300');
    localStorage.setItem('mail:panel', '600');
    localStorage.setItem('mail:bottom', '250');
    const screen = await render(sized);
    expect(width('side')).toBe(300);
    expect(width('panel')).toBe(600);
    expect(find('.nd-workspace-bottom').getBoundingClientRect().height).toBe(250);
    for (const [name, key] of [
      ['Folders', 'ArrowRight'],
      ['Notes', 'ArrowLeft'],
      ['Output', 'ArrowUp'],
    ] as const) {
      const line = screen.getByRole('separator', { name }).element();
      if (line instanceof HTMLElement) line.focus();
      await userEvent.keyboard(`{${key}}`);
    }
    expect(Object.fromEntries(Object.entries(localStorage))).toEqual({
      'mail:sidebar': '316',
      'mail:panel': '616',
      'mail:bottom': '266',
    });
  });

  test('Enter gives the normal size, also the next time', async () => {
    await page.viewport(1600, 800);
    const screen = await render(sized);
    const line = screen.getByRole('separator', { name: 'Folders' }).element();
    if (line instanceof HTMLElement) line.focus();
    await userEvent.keyboard('{Enter}');
    expect(width('side')).toBe(320);
    await screen.unmount();
    await render(sized);
    expect(width('side')).toBe(320);
  });

  test('a size that makes no sense gives the normal one', async () => {
    await page.viewport(1600, 800);
    await render(<Workspace sidebar={{ label: 'Folders', content: 'Inbox', defaultSize: Number.NaN }} />);
    expect(width('side')).toBe(320);
  });
});
