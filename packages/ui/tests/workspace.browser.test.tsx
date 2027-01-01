import { Profiler, StrictMode, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, server, userEvent, type Locator } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  BackProvider,
  Button,
  Card,
  Menu,
  MenuItem,
  RailButton,
  Splitter,
  Workspace,
  type WorkspaceChange,
  type WorkspaceProps,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import { body, handle, hold, panel, still, width } from './workspace-tools.ts';

beforeEach(() => {
  setLook('paper', 'light');
  localStorage.clear();
});

afterEach(async () => {
  document.documentElement.removeAttribute('dir');
  vi.restoreAllMocks();
  localStorage.clear();
  await page.viewport(1024, 768);
});

const lines = (count: number): ReactElement[] =>
  Array.from({ length: count }, (_, index) => <p key={index}>Line {index}</p>);

const twoPanels: Record<string, ReactNode> = { mail: lines(80), chat: lines(80) };

interface AppProps extends Pick<WorkspaceProps, 'storageKey' | 'resize' | 'bottom' | 'dir'> {
  panels?: Record<string, ReactNode>;
  first?: string;
  sideOpen?: boolean;
  children?: ReactNode;
  closeOnBack?: boolean;
  onClosed?: () => void;
  onChange?: (part: string, open: boolean, change: WorkspaceChange) => void;
}

/** An application with two panels, and a button for each state. */
function App({
  panels = twoPanels,
  first,
  sideOpen: startOpen = true,
  children,
  closeOnBack,
  onClosed,
  onChange,
  ...rest
}: AppProps): ReactElement {
  const [shown, setShown] = useState(first ?? 'mail');
  const [open, setOpen] = useState(first !== undefined);
  const [wide, setWide] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [sideOpen, setSideOpen] = useState(startOpen);
  const [link, setLink] = useState(true);
  const fallback = useRef<HTMLButtonElement>(null);
  return (
    <Workspace
      {...rest}
      sidebar={{
        label: 'Folders',
        open: sideOpen,
        onOpenChange: (next, change) => {
          onChange?.('sidebar', next, change);
          setSideOpen(next);
        },
        rail: <RailButton />,
        content: (
          <>
            <RailButton />
            <button type="button">Inbox</button>
            {lines(80)}
          </>
        ),
      }}
      panel={{
        id: shown,
        label: 'Details',
        open,
        wide,
        expanded,
        onWideChange: setWide,
        focusFallback: fallback,
        ...(closeOnBack === undefined ? {} : { closeOnBack }),
        onOpenChange: (next, change) => {
          onChange?.('panel', next, change);
          setOpen(next);
          setExpanded(false);
        },
        ...(onClosed ? { onClosed } : {}),
        content: (
          <>
            <button type="button" onClick={() => setWide(!wide)}>
              Wide
            </button>
            <button type="button" onClick={() => setExpanded(!expanded)}>
              Expand
            </button>
            <button type="button" onClick={() => setLink(false)}>
              Remove the link
            </button>
            {panels[shown]}
          </>
        ),
      }}
    >
      <RailButton label="Show folders" />
      {link ? (
        <Button
          onClick={() => {
            setShown('mail');
            setOpen(true);
          }}
        >
          Mail
        </Button>
      ) : null}
      <Button
        ref={fallback}
        onClick={() => {
          setShown('chat');
          setOpen(true);
        }}
      >
        Chat
      </Button>
      <input aria-label="Answer" />
      <Menu trigger={<Button>More</Button>}>
        <MenuItem onClick={() => setOpen(true)}>Open the panel</MenuItem>
      </Menu>
      {children ?? lines(80)}
    </Workspace>
  );
}

/** Its button goes away when the panel opens. */
function Once(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Workspace panel={{ id: 'a', label: 'Details', open, onOpenChange: setOpen, content: 'Text' }}>
      {open ? null : (
        <button type="button" onClick={() => setOpen(true)}>
          Show
        </button>
      )}
    </Workspace>
  );
}

function storeElsewhere(size: string): void {
  localStorage.setItem('app:panel', size);
  window.dispatchEvent(new StorageEvent('storage', { key: 'app:panel', newValue: size }));
}

function blocked(): never {
  throw new DOMException('Blocked', 'SecurityError');
}

function prevent(event: Event): void {
  event.preventDefault();
}

/** Its panel is open from the start, so no button opened it. */
function Open(): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <Workspace
      panel={{ id: 'p', label: 'Details', open, onOpenChange: setOpen, content: <Button>File</Button> }}
    >
      <Workspace>Text</Workspace>
    </Workspace>
  );
}

describe('the sizes', () => {
  test('are the normal ones, and stay inside the limits', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App first="mail" />);
    expect(width(screen, 'side')).toBe(320);
    expect(width(screen, 'area')).toBe(1280);
    expect(width(screen, 'panel')).toBe(666);
    expect(width(screen, 'column')).toBe(1280 - 666);
    const line = handle(screen);
    await expect.element(line).toHaveAttribute('aria-valuenow', '666');
    expect(line.getAttribute('aria-valuemin')).toBe('320');
    expect(line.getAttribute('aria-valuemax')).toBe('900');
    expect(line.getAttribute('aria-orientation')).toBe('vertical');
    const side = handle(screen, 'Folders');
    expect(side.getAttribute('aria-valuenow')).toBe('320');
    expect(side.getAttribute('aria-valuemin')).toBe('240');
    expect(side.getAttribute('aria-valuemax')).toBe('560');
    await page.viewport(1300, 800);
    // The sidebar is its rail now.
    await expect.poll(() => width(screen, 'panel')).toBe(Math.round((1300 - 48) * 0.52));
    await expect.element(line).toHaveAttribute('aria-valuemax', '872');
  });

  test.each(['ltr', 'rtl'])('the arrow keys move the line where the eye sees it: %s', async (dir) => {
    await page.viewport(1600, 800);
    document.documentElement.dir = dir;
    const screen = await render(<App first="mail" />);
    const [larger, smaller] = dir === 'ltr' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    handle(screen).focus();
    await userEvent.keyboard(`{${larger}}`);
    expect(width(screen, 'panel')).toBe(682);
    await userEvent.keyboard(`{Shift>}{${smaller}}{/Shift}`);
    expect(width(screen, 'panel')).toBe(618);
    await userEvent.keyboard('{Home}');
    expect(width(screen, 'panel')).toBe(320);
    await userEvent.keyboard('{End}');
    expect(width(screen, 'panel')).toBe(900);
    await userEvent.keyboard('{Enter}');
    expect(width(screen, 'panel')).toBe(666);

    // At the sidebar, the same arrows do the opposite, but Home is still its smallest size.
    handle(screen, 'Folders').focus();
    await userEvent.keyboard(`{${smaller}}`);
    expect(width(screen, 'side')).toBe(336);
    await userEvent.keyboard('{Home}');
    expect(width(screen, 'side')).toBe(240);
    await userEvent.keyboard('{End}');
    expect(width(screen, 'side')).toBe(560);
    await userEvent.keyboard('{Enter}');
    expect(width(screen, 'side')).toBe(320);
  });

  test('a drag changes the size without React, and stores it one time', async () => {
    await page.viewport(1600, 800);
    const draws = vi.fn();
    const store = vi.spyOn(Storage.prototype, 'setItem');
    const screen = await render(
      <Profiler id="app" onRender={draws}>
        <App first="mail" storageKey="app" />
      </Profiler>,
    );
    const answer = screen.getByRole('textbox', { name: 'Answer' }).element();
    if (answer instanceof HTMLElement) answer.focus();
    await still();
    draws.mockClear();
    const drag = hold(handle(screen));
    for (let by = -1; by >= -60; by--) drag.move(by);
    expect(width(screen, 'panel')).toBe(726);
    expect(width(screen, 'column')).toBe(1280 - 726);
    expect(handle(screen).getAttribute('aria-valuenow')).toBe('726');
    expect(draws).not.toHaveBeenCalled();
    expect(store).not.toHaveBeenCalled();
    drag.end();
    await vi.waitFor(() => expect(draws).toHaveBeenCalled());
    expect(store).toHaveBeenCalledExactlyOnceWith('app:panel', '726');
    expect(width(screen, 'panel')).toBe(726);
    expect(document.activeElement).toBe(answer);
    // A drag stops at the limit.
    const next = hold(handle(screen));
    next.move(-2000);
    expect(width(screen, 'panel')).toBe(900);
    next.end();
    expect(localStorage.getItem('app:panel')).toBe('900');
  });

  test('Escape in a drag brings the size back, and closes nothing', async () => {
    await page.viewport(1600, 800);
    const change = vi.fn();
    const screen = await render(<App first="mail" storageKey="app" onChange={change} />);
    const drag = hold(handle(screen));
    drag.move(-100);
    expect(width(screen, 'panel')).toBe(766);
    await userEvent.keyboard('{Escape}');
    expect(width(screen, 'panel')).toBe(666);
    drag.move(-200);
    drag.end();
    expect(width(screen, 'panel')).toBe(666);
    expect(localStorage.length).toBe(0);
    expect(change).not.toHaveBeenCalled();
    expect(handle(screen).getAttribute('aria-valuenow')).toBe('666');
  });

  test('the second mode moves only the line', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App first="mail" resize="line" />);
    const node = handle(screen);
    const drag = hold(node);
    drag.move(-100);
    expect(width(screen, 'panel')).toBe(666);
    expect(new DOMMatrix(getComputedStyle(node, '::before').transform).e).toBe(-100);
    drag.end();
    await expect.poll(() => width(screen, 'panel')).toBe(766);
    expect(new DOMMatrix(getComputedStyle(node, '::before').transform).e).toBe(0);
  });

  test('a real pointer drags the line, and a double press brings the normal size back', async () => {
    await page.viewport(1400, 800);
    const screen = await render(<App first="mail" />);
    const start = width(screen, 'panel');
    await userEvent.dragAndDrop(
      screen.getByRole('separator', { name: 'Details' }),
      screen.getByRole('textbox', { name: 'Answer' }),
      // The cursor of the drag is over the complete page.
      { force: true },
    );
    expect(width(screen, 'panel')).toBeGreaterThan(start);
    await userEvent.dblClick(screen.getByRole('separator', { name: 'Details' }));
    expect(width(screen, 'panel')).toBe(start);
  });

  test('a narrow window does not change what is stored', async () => {
    localStorage.setItem('app:panel', '900');
    localStorage.setItem('app:sidebar', '500');
    await page.viewport(1800, 800);
    const screen = await render(<App first="mail" storageKey="app" />);
    expect(width(screen, 'panel')).toBe(900);
    expect(width(screen, 'side')).toBe(500);
    await page.viewport(1300, 800);
    await expect.poll(() => width(screen, 'panel')).toBe(872);
    // A key that can change nothing also stores nothing.
    handle(screen).focus();
    await userEvent.keyboard('{ArrowLeft}{End}');
    expect(localStorage.getItem('app:panel')).toBe('900');
    await page.viewport(1000, 800);
    await page.viewport(1800, 800);
    await expect.poll(() => width(screen, 'panel')).toBe(900);
    // The sidebar was a rail, and comes back with the next picture.
    await expect.poll(() => width(screen, 'side')).toBe(500);
  });

  test('follow a change in a different tab, and work without a storage', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App first="mail" storageKey="app" />);
    storeElsewhere('500');
    await expect.poll(() => width(screen, 'panel')).toBe(500);
    storeElsewhere('wrong');
    await expect.poll(() => width(screen, 'panel')).toBe(666);
    await screen.unmount();

    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(blocked);
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(blocked);
    const second = await render(<App first="mail" storageKey="blocked" />);
    handle(second).focus();
    await userEvent.keyboard('{Home}');
    expect(width(second, 'panel')).toBe(320);
    await userEvent.keyboard('{Enter}');
    expect(width(second, 'panel')).toBe(666);
  });

  test('a panel is wide until the user drags, or until it closes', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App first="mail" storageKey="app" />);
    handle(screen).focus();
    await userEvent.keyboard('{Home}');
    const wide = screen.getByRole('button', { name: 'Wide' });
    await wide.click();
    expect(width(screen, 'panel')).toBe(1280 * 0.45);
    const drag = hold(handle(screen));
    drag.move(-10);
    expect(width(screen, 'panel')).toBe(1280 * 0.45 + 10);
    drag.end();
    await still();
    expect(width(screen, 'panel')).toBe(1280 * 0.45 + 10);
    expect(localStorage.getItem('app:panel')).toBe('586');
    await wide.click();
    expect(width(screen, 'panel')).toBe(746);
    await screen.getByRole('button', { name: 'Close' }).click();
    await expect.element(screen.getByRole('complementary')).not.toBeInTheDocument();
    await screen.getByRole('button', { name: 'Mail' }).click();
    expect(width(screen, 'panel')).toBe(586);
  });

  test('a bottom panel has a height with the same line', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App storageKey="app" bottom={{ label: 'Output', content: 'Lines' }} />);
    const height = (): number =>
      Math.round(screen.getByRole('region', { name: 'Output' }).element().getBoundingClientRect().height);
    expect(height()).toBe(320);
    const line = handle(screen, 'Output');
    expect(line.getAttribute('aria-orientation')).toBe('horizontal');
    line.focus();
    await userEvent.keyboard('{ArrowUp}');
    expect(height()).toBe(336);
    await userEvent.keyboard('{End}');
    expect(height()).toBe(640);
    await userEvent.keyboard('{Home}');
    expect(height()).toBe(120);
    const drag = hold(line);
    drag.move(-80);
    expect(height()).toBe(200);
    drag.end();
    expect(localStorage.getItem('app:bottom')).toBe('200');
  });
});

/** The keys of our application that something read. */
const keys = (read: { mock: { calls: string[][] } }): string[] =>
  read.mock.calls.map(([key = '']) => key).filter((key) => key.startsWith('app:'));

const withText = (count: number): ReactElement => (
  <App storageKey="app">
    <p>Text {count}</p>
  </App>
);

describe('the storage', () => {
  test('is read one time for each part that is there, and not again in each render', async () => {
    await page.viewport(1600, 800);
    localStorage.setItem('app:sidebar', '300');
    const read = vi.spyOn(Storage.prototype, 'getItem');
    const screen = await render(withText(0));
    for (let count = 1; count <= 20; count++) await screen.rerender(withText(count));
    expect(width(screen, 'side')).toBe(300);
    // There is nothing at the bottom.
    expect(keys(read).toSorted()).toEqual(['app:panel', 'app:sidebar']);
  });

  test('of a part that comes later is read when it comes', async () => {
    await page.viewport(1600, 800);
    localStorage.setItem('app:bottom', '250');
    const read = vi.spyOn(Storage.prototype, 'getItem');
    const screen = await render(<App storageKey="app" />);
    expect(keys(read)).not.toContain('app:bottom');
    await screen.rerender(<App storageKey="app" bottom={{ label: 'Output', content: 'Lines' }} />);
    expect(keys(read).filter((key) => key === 'app:bottom')).toHaveLength(1);
    // The room for it is measured after the first picture.
    await expect
      .element(screen.getByRole('separator', { name: 'Output' }))
      .toHaveAttribute('aria-valuenow', '250');
  });

  test.each([null, 'app:sidebar'])('can change in a different tab: %s', async (key) => {
    await page.viewport(1600, 800);
    localStorage.setItem('app:sidebar', '300');
    const screen = await render(<App storageKey="app" />);
    expect(width(screen, 'side')).toBe(300);
    localStorage.setItem('app:sidebar', '400');
    window.dispatchEvent(new StorageEvent('storage', { key, storageArea: localStorage }));
    await expect.poll(() => width(screen, 'side')).toBe(400);
  });

  test('can change while no workspace is there', async () => {
    await page.viewport(1600, 800);
    localStorage.setItem('app:sidebar', '300');
    const first = await render(<App storageKey="app" />);
    await first.unmount();
    localStorage.setItem('app:sidebar', '400');
    const screen = await render(<App storageKey="app" />);
    expect(width(screen, 'side')).toBe(400);
  });
});

/**
 * The size of a part in each picture that the browser draws. A `ResizeObserver` runs after the layout and directly before
 * the paint, and the other observer runs before the first picture with a new part.
 */
function pictures(): Record<string, number[]> {
  const seen: Record<string, number[]> = { sidebar: [], place: [], bottom: [] };
  const known = new Set<Element>();
  const sizes = new ResizeObserver((entries) => {
    for (const { target } of entries) {
      const name = Object.keys(seen).find((each) => target.classList.contains(`nd-workspace-${each}`)) ?? '';
      const { width: across, height } = target.getBoundingClientRect();
      seen[name]?.push(Math.round(name === 'bottom' ? height : across));
    }
  });
  const look = (): void => {
    for (const part of document.querySelectorAll(
      '.nd-workspace-sidebar, .nd-workspace-place, .nd-workspace-bottom',
    ))
      if (!known.has(part)) {
        known.add(part);
        sizes.observe(part);
      }
  };
  const parts = new MutationObserver(look);
  parts.observe(document.body, { subtree: true, childList: true });
  onTestFinished(() => {
    parts.disconnect();
    sizes.disconnect();
  });
  return seen;
}

describe('no picture has a wrong size', () => {
  beforeEach(async () => {
    await page.viewport(1600, 800);
    localStorage.setItem('app:sidebar', '300');
    localStorage.setItem('app:panel', '500');
    localStorage.setItem('app:bottom', '250');
  });
  const bottom = { label: 'Output', content: 'Lines' };

  test('in the first drawing', async () => {
    const seen = pictures();
    await render(<App first="mail" storageKey="app" bottom={bottom} />);
    await still();
    expect(seen).toEqual({ sidebar: [300], place: [500], bottom: [250] });
  });

  test('of a part that comes or opens later', async () => {
    const seen = pictures();
    const screen = await render(<App storageKey="app" />);
    await still();
    await screen.rerender(<App storageKey="app" bottom={bottom} />);
    await still();
    expect(seen['bottom']).toEqual([250]);
    await screen.getByRole('button', { name: 'Mail' }).click();
    await still();
    expect(seen['sidebar']).toEqual([300]);
    expect(seen['place']?.filter((size) => size > 0)).toEqual([500]);
  });

  test('after the HTML of the server', async () => {
    const app = <App first="mail" storageKey="app" bottom={bottom} />;
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const html = renderToString(app);
    quiet.mockRestore();
    const container = document.createElement('div');
    const seen = pictures();
    document.body.append(container);
    // oxlint-disable-next-line no-restricted-properties -- this is the HTML of the server
    container.innerHTML = html;
    await still();
    // Before the script starts, nobody can read the storage.
    const normal = structuredClone(seen);
    expect(normal['sidebar']).toEqual([320]);
    const root = hydrateRoot(container, app);
    onTestFinished(() => {
      root.unmount();
      container.remove();
    });
    await still();
    // Then there is one change, and no picture between the two sizes.
    for (const [name, size] of [
      ['sidebar', 300],
      ['place', 500],
      ['bottom', 250],
    ] as const)
      expect(seen[name]).toEqual([...(normal[name] ?? []), size]);
  });
});

test('the content is the lightest pane, and a card in it has a line around it', async () => {
  await render(
    <App first="mail">
      <Card>A card</Card>
    </App>,
  );
  const styles = [
    '.nd-workspace-sidebar',
    '.nd-workspace-panel',
    '.nd-workspace-main',
    '.nd-workspace-main .nd-card',
  ];
  const [list, column, main, card] = styles.map((part) => {
    const element = document.querySelector(part);
    if (!element) throw new Error(`No ${part}`);
    return getComputedStyle(element);
  });
  expect([list, column, main, card].map((style) => style?.backgroundColor)).toEqual([
    'rgb(234, 231, 224)',
    'rgb(234, 231, 224)',
    'rgb(252, 251, 248)',
    'rgb(255, 255, 255)',
  ]);
  expect(card?.boxShadow).toMatch(/0px 0px 0px 1px$/);
  await expectNoFaults();
});

test('the server writes the normal sizes, and the page then has the size of the user', async () => {
  await page.viewport(1600, 800);
  localStorage.setItem('app:panel', '500');
  const app = <App first="mail" storageKey="app" />;
  // In a browser, React 18 warns about each effect of the server.
  const quiet = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const html = renderToString(app);
  quiet.mockRestore();
  const fault = vi.spyOn(console, 'error');
  const container = document.createElement('div');
  document.body.append(container);
  // oxlint-disable-next-line no-restricted-properties -- this is the HTML of the server
  container.innerHTML = html;
  const element = container.querySelector('aside');
  expect(element?.getBoundingClientRect().width).toBeCloseTo(1280 * 0.52, 0);
  const root = hydrateRoot(container, app);
  onTestFinished(() => {
    root.unmount();
    container.remove();
  });
  await expect.poll(() => element?.getBoundingClientRect().width).toBe(500);
  expect(container.querySelector('aside')).toBe(element);
  expect(fault).not.toHaveBeenCalled();
});

/** The words of both parts take no focus, and the button in the panel goes away with its press. */
function Words({ onChange }: { onChange: (open: boolean) => void }): ReactElement {
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState(false);
  return (
    <Workspace
      panel={{
        id: 'p',
        label: 'Changes',
        open,
        onOpenChange: (next) => {
          onChange(next);
          setOpen(next);
        },
        content: (
          <>
            <p>Words of the panel</p>
            {done ? null : <Button onClick={() => setDone(true)}>Done</Button>}
          </>
        ),
      }}
    >
      <Button onClick={() => setOpen(true)}>Show</Button>
      <p>Words of the content</p>
    </Workspace>
  );
}
const loseFocus = (): void => {
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
};

describe('the panel', () => {
  test('is a part of the page beside the content, and has no focus of its own', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App />);
    expect(screen.container.querySelector('aside')?.checkVisibility()).toBe(false);
    const button = screen.getByRole('button', { name: 'Mail' });
    await button.click();
    await expect.element(screen.getByRole('complementary', { name: 'Details' })).toBeVisible();
    await expect.element(button).toHaveFocus();
    await screen.getByRole('textbox', { name: 'Answer' }).fill('Yes');
    await still();
    await expectNoFaults();
  });

  test('gives the focus back to its button, or to what the application names', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App />);
    await screen.getByRole('button', { name: 'Mail' }).click();
    await screen.getByRole('button', { name: 'Expand' }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('button', { name: 'Mail' })).toHaveFocus();
    await screen.getByRole('button', { name: 'Mail' }).click();
    await screen.getByRole('button', { name: 'Remove the link' }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('button', { name: 'Chat' })).toHaveFocus();
  });

  test('gives the focus to the content if nobody opened it', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<Open />);
    await still();
    const file = screen.getByRole('button', { name: 'File' }).element();
    if (file instanceof HTMLElement) file.focus();
    await userEvent.keyboard('{Escape}');
    await still();
    await expect.element(screen.getByRole('main')).toHaveFocus();
  });

  test('gives the focus to the button of a menu that opened it', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App />);
    await screen.getByRole('button', { name: 'More' }).click();
    await screen.getByRole('menuitem', { name: 'Open the panel' }).click();
    await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
    await expect.element(screen.getByRole('button', { name: 'More' })).toHaveFocus();
    await screen.getByRole('button', { name: 'Expand' }).click();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('button', { name: 'More' })).toHaveFocus();
  });

  test('takes the focus only if the focus would be lost', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<Once />);
    await still();
    const show = screen.getByRole('button', { name: 'Show' }).element();
    if (show instanceof HTMLElement) show.focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('complementary')).toHaveFocus();
  });

  test('closes with Escape only if the key is for it', async () => {
    await page.viewport(1600, 800);
    const change = vi.fn();
    const screen = await render(<App first="mail" onChange={change} />);
    // The focus is in the content.
    await screen.getByRole('textbox', { name: 'Answer' }).click();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    // A menu is open.
    await screen.getByRole('button', { name: 'More' }).click();
    await expect.element(screen.getByRole('menu')).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('menu')).not.toBeInTheDocument();
    expect(change).not.toHaveBeenCalled();
    // Something else uses the key.
    const inside = screen.getByRole('button', { name: 'Wide' }).element();
    if (inside instanceof HTMLElement) inside.focus();
    inside.addEventListener('keydown', prevent);
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    inside.removeEventListener('keydown', prevent);
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledExactlyOnceWith('panel', false, { reason: 'escape' });
  });

  test('Escape in a field with a text does not close it', async () => {
    await page.viewport(1600, 800);
    const change = vi.fn();
    const content = (
      <>
        <textarea aria-label="Message" />
        <input type="checkbox" aria-label="Seen" />
      </>
    );
    await render(
      <Workspace panel={{ id: 'p', label: 'Changes', open: true, onOpenChange: change, content }}>
        Text
      </Workspace>,
    );
    await still();
    const field = page.getByRole('textbox', { name: 'Message' });
    await field.fill('Use the token');
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    await expect.element(field).toHaveValue('Use the token');
    await field.fill('');
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledExactlyOnceWith(false, { reason: 'escape' });
    const box = page.getByRole('checkbox', { name: 'Seen' }).element();
    if (box instanceof HTMLElement) box.focus();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledTimes(2);
  });

  test('Escape with the focus nowhere closes the panel beside the content only after a press in the panel', async () => {
    await page.viewport(1600, 800);
    const change = vi.fn();
    await render(<Words onChange={change} />);
    const show = page.getByRole('button', { name: 'Show' });
    await show.click();
    // Nobody was in it.
    await userEvent.keyboard('{Escape}');
    loseFocus();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    await page.getByText('Words of the panel').click();
    await page.getByText('Words of the content').click();
    loseFocus();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    await page.getByText('Words of the panel').click();
    loseFocus();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
    // It opens again, and nobody was in it.
    await show.click();
    loseFocus();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledOnce();
    // The control with the focus goes away.
    await page.getByRole('button', { name: 'Done' }).click();
    await expect.element(page.getByRole('button', { name: 'Done' })).not.toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledTimes(2);
  });

  test('Escape with the focus nowhere closes a panel above the content', async () => {
    await page.viewport(1000, 800);
    const change = vi.fn();
    await render(<Words onChange={change} />);
    await page.getByRole('button', { name: 'Show' }).click();
    await expect.element(page.getByRole('dialog')).toBeVisible();
    loseFocus();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
  });

  test('Escape closes it while WebKit still keeps the focus on a control in it that was just hidden', async () => {
    await page.viewport(1600, 800);
    const change = vi.fn();
    await render(<Words onChange={change} />);
    await page.getByRole('button', { name: 'Show' }).click();
    await page.getByRole('button', { name: 'Done' }).click();
    const gone = document.createElement('button');
    const active = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(gone);
    await userEvent.keyboard('{Escape}');
    active.mockRestore();
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
  });

  test('opens and closes at once, and says when it is gone', async () => {
    await page.viewport(1600, 800);
    const closed = vi.fn();
    const move = vi.spyOn(Element.prototype, 'animate');
    const screen = await render(<App onClosed={closed} />);
    await screen.getByRole('button', { name: 'Mail' }).click();
    await screen.getByRole('button', { name: 'Chat' }).click();
    expect(panel(screen).checkVisibility()).toBe(true);
    const place = panel(screen).parentElement;
    expect(closed).not.toHaveBeenCalled();
    await screen.getByRole('button', { name: 'Close' }).click();
    // The content has its room at once, and nothing in the panel can be used.
    expect(place?.inert).toBe(true);
    expect(width(screen, 'column')).toBe(1280);
    expect(panel(screen).checkVisibility()).toBe(false);
    expect(closed).toHaveBeenCalledOnce();
    await screen.getByRole('button', { name: 'Mail' }).click();
    expect(place?.inert).toBe(false);
    expect(panel(screen).checkVisibility()).toBe(true);
    expect(closed).toHaveBeenCalledOnce();
    expect(move).not.toHaveBeenCalled();
  });

  test('each panel keeps its place of reading, also if its content comes later', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App first="mail" />);
    body('mail').scrollTop = 500;
    await vi.waitFor(() => new Promise((done) => requestAnimationFrame(done)));
    await screen.getByRole('button', { name: 'Chat' }).click();
    expect(body('chat').scrollTop).toBe(0);
    await screen.rerender(<App first="mail" panels={{ mail: null, chat: lines(80) }} />);
    await screen.getByRole('button', { name: 'Mail' }).click();
    expect(body('mail').scrollTop).toBe(0);
    await screen.rerender(<App first="mail" />);
    await expect.poll(() => body('mail').scrollTop).toBe(500);
    await screen.getByRole('button', { name: 'Close' }).click();
    await expect.poll(() => panel(screen).checkVisibility()).toBe(false);
    await screen.getByRole('button', { name: 'Mail' }).click();
    expect(body('mail').scrollTop).toBe(500);
  });

  test('covers the content, which keeps its width and its place of reading', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<App first="mail" />);
    const main = screen.getByRole('main').element();
    main.scrollTop = 300;
    await screen.getByRole('button', { name: 'Wide' }).click();
    const before = width(screen, 'column');
    await screen.getByRole('button', { name: 'Expand' }).click();
    expect(width(screen, 'panel')).toBe(1280);
    expect(width(screen, 'column')).toBe(before);
    expect(main.scrollTop).toBe(300);
    expect(main.closest('[inert], [data-nd-behind]')).not.toBeNull();
    expect(screen.container.querySelectorAll('.nd-workspace-panel > .nd-handle')).toHaveLength(0);
    await screen.getByRole('button', { name: 'Expand' }).click();
    expect(width(screen, 'column')).toBe(before);
    expect(main.closest('[inert], [data-nd-behind]')).toBeNull();
  });

  test('can be the content of a tab', async () => {
    await page.viewport(1600, 800);
    const screen = await render(
      <Workspace
        panel={{
          id: 'log',
          tab: 'log-tab',
          label: 'Details',
          open: true,
          onOpenChange: () => undefined,
          header: (
            <div role="tablist" aria-label="Details">
              <button type="button" role="tab" id="log-tab" aria-controls="log" aria-selected>
                Log
              </button>
            </div>
          ),
          content: 'Lines',
        }}
      />,
    );
    expect(screen.getByRole('tabpanel', { name: 'Log' }).element().id).toBe('log');
    await expectNoFaults();
  });
});

describe('a narrow window', () => {
  test.each([
    [1100, 440],
    [900, 900],
    [420, 420],
  ])('at %i px, the panel is a window of %i px', async (size, expected) => {
    await page.viewport(size, 800);
    const change = vi.fn();
    const screen = await render(<App onChange={change} />);
    await screen.getByRole('button', { name: 'Mail' }).click();
    const sheet = screen.getByRole('dialog', { name: 'Details' });
    await expect.element(sheet).toHaveAttribute('aria-modal', 'true');
    await expect.element(sheet).toHaveFocus();
    await still();
    expect(width(screen, 'panel')).toBe(expected);
    await expectNoFaults();
    // The rest of the page is out of reach.
    expect(screen.container.querySelector('main')?.closest('[inert], [data-nd-behind]')).not.toBeNull();
    for (let press = 0; press < 12; press++) {
      await userEvent.keyboard('{Tab}');
      const { activeElement: active } = document;
      expect(active === document.body || sheet.element().contains(active)).toBe(true);
    }
    change.mockClear();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledExactlyOnceWith('panel', false, { reason: 'escape' });
    await expect.element(screen.getByRole('button', { name: 'Mail' })).toHaveFocus();
    expect(screen.container.querySelector('main')?.closest('[inert], [data-nd-behind]')).toBeNull();
  });

  test('a press outside closes the window', async () => {
    await page.viewport(1100, 800);
    const change = vi.fn();
    const screen = await render(<App first="mail" onChange={change} />);
    change.mockClear();
    await userEvent.click(screen.container.querySelector('.nd-workspace-scrim') ?? document.body, {
      position: { x: 100, y: 400 },
    });
    expect(change).toHaveBeenCalledExactlyOnceWith('panel', false, { reason: 'outside' });
  });

  test('the same content goes from the window to the place beside the page and back', async () => {
    await page.viewport(1100, 800);
    let mounts = 0;
    function Content(): ReactElement {
      useState(() => {
        mounts += 1;
      });
      return <>{lines(80)}</>;
    }
    const screen = await render(<App first="mail" panels={{ mail: <Content /> }} />);
    const node = body('mail');
    node.scrollTop = 400;
    await page.viewport(1500, 800);
    await expect.element(screen.getByRole('complementary', { name: 'Details' })).toBeVisible();
    expect(screen.container.querySelector('main')?.closest('[inert], [data-nd-behind]')).toBeNull();
    await page.viewport(1100, 800);
    await expect.element(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
    expect(body('mail')).toBe(node);
    expect(node.scrollTop).toBe(400);
    expect(mounts).toBe(1);
  });

  test('a wide sidebar needs a wider window for the panel beside the content', async () => {
    localStorage.setItem('app:sidebar', '560');
    await page.viewport(1300, 800);
    const screen = await render(<App first="mail" storageKey="app" />);
    await expect.element(screen.getByRole('complementary', { name: 'Details' })).toBeVisible();
    await screen.getByRole('button', { name: 'Open navigation' }).click();
    await expect.element(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
    await page.viewport(1330, 800);
    await expect.element(screen.getByRole('complementary', { name: 'Details' })).toBeVisible();
  });

  test.each([false, true])('the Back button closes the window, strict: %s', async (strict) => {
    await page.viewport(1100, 800);
    history.replaceState({ own: 'state' }, '');
    const change = vi.fn();
    const app = <App onChange={change} />;
    const screen = await render(strict ? <StrictMode>{app}</StrictMode> : app);
    change.mockClear();
    await screen.getByRole('button', { name: 'Mail' }).click();
    await expect.element(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
    await new Promise((done) => setTimeout(done, 50));
    expect(history.state).toMatchObject({ own: 'state', ndSheet: true });
    history.back();
    await vi.waitFor(() => expect(change).toHaveBeenCalledWith('panel', false, { reason: 'back' }));
    expect(history.state).toEqual({ own: 'state' });
    // Closed in a different way, the window takes its entry away.
    await screen.getByRole('button', { name: 'Mail' }).click();
    await expect.poll(() => 'ndSheet' in history.state).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => history.state).toEqual({ own: 'state' });
    history.replaceState(null, '');
  });

  test('the application can keep the Back button for itself', async () => {
    await page.viewport(1100, 800);
    history.replaceState(null, '');
    const screen = await render(<App closeOnBack={false} />);
    await screen.getByRole('button', { name: 'Mail' }).click();
    await expect.element(screen.getByRole('dialog', { name: 'Details' })).toBeVisible();
    expect(history.state).toBeNull();
  });
});

const inList = (): Locator => page.getByRole('button', { name: 'Inbox' });
const openPanel = async (): Promise<void> => page.getByRole('button', { name: 'Mail', exact: true }).click();
function List(): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <Workspace
      sidebar={{
        label: 'Folders',
        rail: <RailButton />,
        content: (
          <button type="button" onClick={() => setOpen(true)}>
            Inbox
          </button>
        ),
      }}
      panel={{ id: 'a', label: 'Details', open, onOpenChange: setOpen, content: 'Text' }}
    >
      Text
    </Workspace>
  );
}

describe('the sidebar', () => {
  test('closes to a rail at once, and is out of reach', async () => {
    await page.viewport(1600, 800);
    const change = vi.fn();
    const screen = await render(<App onChange={change} />);
    await still();
    await screen.getByRole('button', { name: 'Close navigation' }).click();
    expect(width(screen, 'side')).toBe(48);
    expect(width(screen, 'area')).toBe(1552);
    const sidebar = screen.container.querySelector<HTMLElement>('.nd-workspace-sidebar');
    // Its content is out of use without `inert` and `visibility`, because both give each element in it its styles again.
    const inside = sidebar?.querySelector('button');
    expect(inside?.checkVisibility({ visibilityProperty: true })).toBe(false);
    expect(inside && getComputedStyle(inside).visibility).toBe('visible');
    expect(sidebar?.inert).toBe(false);
    expect(sidebar?.contains(document.elementFromPoint(24, 400))).toBe(false);
    expect(screen.getByRole('region', { name: 'Folders' }).query()).toBeNull();
    expect(sidebar?.getBoundingClientRect().width).toBe(320);
    expect(change).toHaveBeenCalledExactlyOnceWith('sidebar', false, { reason: 'press' });
    const show = screen.getByRole('button', { name: 'Open navigation' });
    await expect.element(show).toHaveFocus();
    await userEvent.tab();
    expect(sidebar?.contains(document.activeElement)).toBe(false);
    await userEvent.tab({ shift: true });
    await expect.element(show).toHaveFocus();
    await expectNoFaults();
    await userEvent.keyboard('{Enter}');
    await expect.element(screen.getByRole('button', { name: 'Close navigation' })).toHaveFocus();
    expect(inside?.checkVisibility({ visibilityProperty: true })).toBe(true);
    await expect.element(screen.getByRole('region', { name: 'Folders' })).toBeInTheDocument();
  });

  test('starts closed below 960 px, and a wide window opens it again', async () => {
    await page.viewport(900, 800);
    const change = vi.fn();
    const screen = await render(<App onChange={change} />);
    expect(width(screen, 'side')).toBe(48);
    expect(change).toHaveBeenCalledExactlyOnceWith('sidebar', false, { reason: 'window' });
    await screen.getByRole('button', { name: 'Open navigation' }).click();
    expect(width(screen, 'side')).toBe(320);
    await screen.getByRole('button', { name: 'Close navigation' }).click();
    change.mockClear();
    await page.viewport(1200, 800);
    await expect.poll(() => width(screen, 'side')).toBe(320);
    expect(change).toHaveBeenCalledExactlyOnceWith('sidebar', true, { reason: 'window' });
  });

  describe('beside a panel in a window of 1280 px', () => {
    test('becomes its rail, and comes back when the panel closes', async () => {
      await page.viewport(1280, 700);
      const change = vi.fn();
      const screen = await render(<App onChange={change} />);
      expect(width(screen, 'side')).toBe(320);
      await openPanel();
      expect(width(screen, 'side')).toBe(48);
      expect(width(screen, 'place')).toBeGreaterThan(600);
      expect(change).toHaveBeenLastCalledWith('sidebar', false, { reason: 'window' });
      await userEvent.keyboard('{Escape}');
      panel(screen).querySelector<HTMLElement>('button')?.focus();
      await userEvent.keyboard('{Escape}');
      await expect.poll(() => width(screen, 'side')).toBe(320);
      expect(change).toHaveBeenLastCalledWith('sidebar', true, { reason: 'window' });
      await expect.element(screen.getByRole('button', { name: 'Mail', exact: true })).toHaveFocus();
    });

    test('the choice of the user counts: open beside the panel, and closed after it', async () => {
      await page.viewport(1280, 700);
      const screen = await render(<App sideOpen={false} />);
      await openPanel();
      await screen.getByRole('button', { name: 'Open navigation' }).click();
      expect(width(screen, 'side')).toBe(320);
      await expect.element(inList()).toBeVisible();
      panel(screen).focus();
      await userEvent.keyboard('{Escape}');
      expect(width(screen, 'side')).toBe(320);
      await openPanel();
      expect(width(screen, 'side')).toBe(48);
      await screen.getByRole('button', { name: 'Open navigation' }).click();
      await screen.getByRole('button', { name: 'Close navigation' }).click();
      panel(screen).focus();
      await userEvent.keyboard('{Escape}');
      await still();
      expect(width(screen, 'side')).toBe(48);
    });

    test('gives the focus back to the row that opened the panel', async () => {
      await page.viewport(1280, 700);
      const screen = await render(<List />);
      await inList().click();
      expect(width(screen, 'side')).toBe(48);
      expect(document.activeElement).not.toBe(document.body);
      await screen.getByRole('button', { name: 'Close', exact: true }).click();
      expect(width(screen, 'side')).toBe(320);
      await expect.element(inList()).toHaveFocus();
    });

    test('stays open from 1400 px on, and without a rail', async () => {
      await page.viewport(1400, 700);
      const screen = await render(<App />);
      await openPanel();
      expect(width(screen, 'side')).toBe(320);
      await page.viewport(1300, 700);
      await expect.poll(() => width(screen, 'side')).toBe(48);
      await page.viewport(1400, 700);
      await expect.poll(() => width(screen, 'side')).toBe(320);
      await screen.unmount();
      await page.viewport(1280, 700);
      const other = await render(
        <Workspace
          sidebar={{ label: 'Folders', content: 'Text' }}
          panel={{ id: 'a', label: 'Details', open: true, onOpenChange: () => undefined, content: 'Text' }}
        />,
      );
      expect(width(other, 'side')).toBe(320);
    });
  });

  test('a sidebar that the user closed stays closed', async () => {
    await page.viewport(900, 800);
    const change = vi.fn();
    const screen = await render(<App sideOpen={false} onChange={change} />);
    await page.viewport(1200, 800);
    await page.viewport(700, 800);
    await page.viewport(1200, 800);
    expect(width(screen, 'side')).toBe(48);
    expect(change).not.toHaveBeenCalled();
  });

  test('lies over the content below 760 px', async () => {
    await page.viewport(700, 800);
    const change = vi.fn();
    const screen = await render(<App onChange={change} />);
    const show = screen.getByRole('button', { name: 'Open navigation' });
    await show.click();
    expect(width(screen, 'side')).toBe(48);
    // It takes no room from the content, so it has its complete width.
    expect(width(screen, 'sidebar')).toBe(320);
    expect(screen.container.querySelector('main')?.closest('[inert], [data-nd-behind]')).toBeNull();
    await still();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenLastCalledWith('sidebar', false, { reason: 'escape' });
    await expect.element(show).toHaveFocus();
    await show.click();
    await screen.getByRole('textbox', { name: 'Answer' }).click();
    expect(change).toHaveBeenLastCalledWith('sidebar', false, { reason: 'outside' });
    await expect.element(screen.getByRole('textbox', { name: 'Answer' })).toHaveFocus();
  });

  test.each([
    [470, 320],
    [350, 306],
  ])('at %i px, it is a modal window of %i px', async (size, expected) => {
    await page.viewport(size, 800);
    const screen = await render(<App />);
    expect(width(screen, 'side')).toBe(0);
    const inbox = screen.container.querySelector('.nd-workspace-sidebar button:nth-of-type(2)');
    await screen.getByRole('button', { name: 'Show folders' }).click();
    const drawer = screen.getByRole('dialog', { name: 'Folders' });
    await expect.element(drawer).toHaveFocus();
    await still();
    expect(width(screen, 'sidebar')).toBe(expected);
    expect(screen.container.querySelector('main')?.closest('[inert], [data-nd-behind]')).not.toBeNull();
    // Nothing is new in it.
    expect(screen.container.querySelector('.nd-workspace-sidebar button:nth-of-type(2)')).toBe(inbox);
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('button', { name: 'Show folders' })).toHaveFocus();
    expect(screen.container.querySelector('main')?.closest('[inert], [data-nd-behind]')).toBeNull();
  });

  test('without a rail, it closes completely and a button in the content opens it', async () => {
    await page.viewport(1200, 800);
    const screen = await render(
      <Workspace sidebar={{ label: 'Folders', content: <RailButton label="Hide" /> }}>
        <RailButton label="Show" />
      </Workspace>,
    );
    expect(screen.container.querySelector('main')?.textContent).toBe('');
    expect(screen.container.querySelectorAll('main button')).toHaveLength(0);
    await screen.getByRole('button', { name: 'Hide' }).click();
    expect(width(screen, 'side')).toBe(0);
    await expect.element(screen.getByRole('button', { name: 'Show' })).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    expect(width(screen, 'side')).toBe(320);
  });
});

test('a drag of the line in a splitter does not draw React', async () => {
  await page.viewport(1032, 800);
  const draws = vi.fn();
  const change = vi.fn();
  const screen = await render(
    <Profiler id="splitter" onRender={draws}>
      <Splitter
        panes={[
          { label: 'List', content: 'A' },
          { label: 'Details', content: 'B', min: 20 },
        ]}
        onValueChange={change}
      />
    </Profiler>,
  );
  draws.mockClear();
  const node = handle(screen, 'List');
  const pane = screen.getByRole('region', { name: 'List' }).element();
  const start = pane.getBoundingClientRect().width;
  const drag = hold(node);
  for (let by = 1; by <= 50; by++) drag.move(by);
  expect(pane.getBoundingClientRect().width).toBeCloseTo(start + 50, 0);
  expect(draws).not.toHaveBeenCalled();
  drag.end();
  expect(change).toHaveBeenCalledOnce();
  await vi.waitFor(() => expect(draws).toHaveBeenCalled());
  const again = hold(node);
  again.move(-100);
  again.end('pointercancel');
  expect(pane.getBoundingClientRect().width).toBeCloseTo(start + 50, 0);
});

test('a drag with 2,000 elements in the content stays fast', async () => {
  await page.viewport(1600, 900);
  const draws = vi.fn();
  const screen = await render(
    <Profiler id="app" onRender={draws}>
      <App first="mail">{lines(2000)}</App>
    </Profiler>,
  );
  await still();
  draws.mockClear();
  const drag = hold(handle(screen));
  const times: number[] = [];
  for (let step = 0; step < 60; step++) {
    const start = performance.now();
    drag.move(step % 2 ? -step * 3 : -step * 3 - 20);
    // The browser must lay out the page for this.
    width(screen, 'column');
    times.push(performance.now() - start);
  }
  expect(draws).not.toHaveBeenCalled();
  drag.end();
  times.sort((a, b) => a - b);
  const middle = times[30] ?? 0;
  if (import.meta.env['VITE_REPORT'])
    console.log(
      server.browser,
      `script and layout: middle ${middle.toFixed(2)} ms, longest ${(times.at(-1) ?? 0).toFixed(2)} ms`,
    );
  expect(middle).toBeLessThan(100);
});

function SheetWithMenu(): ReactElement {
  const [open, setOpen] = useState(true);
  return (
    <BackProvider always>
      <Workspace
        panel={{
          id: 'details',
          label: 'Details',
          open,
          onOpenChange: setOpen,
          content: (
            <Menu trigger={<Button>More</Button>}>
              <MenuItem>Copy</MenuItem>
            </Menu>
          ),
        }}
      >
        Text
      </Workspace>
    </BackProvider>
  );
}

test('with a BackProvider, Back closes the menu in a sheet first, and then the sheet', async () => {
  await page.viewport(700, 700);
  await render(<SheetWithMenu />);
  await page.getByRole('button', { name: 'More' }).click();
  await expect.element(page.getByRole('menu')).toBeVisible();
  await new Promise((done) => setTimeout(done, 100));
  history.back();
  await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
  await expect.element(page.getByRole('dialog', { name: 'Details' })).toBeVisible();
  await new Promise((done) => setTimeout(done, 100));
  history.back();
  await expect.element(page.getByRole('dialog', { name: 'Details' })).not.toBeInTheDocument();
});

// WHY: with it, a letter in a field or a word of an answer costs the layout of one pane, and not of the page. Chromium does
// this only for a box that is no child of a flex or a grid box.
test('each pane is a layout root', async () => {
  await page.viewport(1600, 800);
  const { container } = await render(<App first="mail" bottom={{ label: 'Output', content: 'Lines' }} />);
  const panes = [...container.querySelectorAll('.nd-workspace-main, .nd-workspace-scroll')];
  expect(panes).toHaveLength(4);
  for (const pane of panes) {
    const { contain, position } = getComputedStyle(pane);
    expect([contain, position]).toEqual(['strict', 'absolute']);
    expect(getComputedStyle(pane.parentElement ?? pane).display).toBe('block');
    const { width: across, height } = pane.getBoundingClientRect();
    expect(Math.min(across, height)).toBeGreaterThan(100);
  }
});

test.each([false, true])(
  'starts with one picture, with an open panel beside the content: %s',
  async (open) => {
    await page.viewport(1600, 800);
    const commits: string[] = [];
    await render(
      <Profiler id="start" onRender={(_, phase) => commits.push(phase)}>
        <Workspace
          sidebar={{ label: 'Folders', content: 'Inbox' }}
          panel={{ id: 'log', label: 'Details', open, onOpenChange: () => undefined, content: 'Words' }}
        >
          Text
        </Workspace>
      </Profiler>,
    );
    await still();
    expect(commits).toEqual(['mount']);
  },
);
