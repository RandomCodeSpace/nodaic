// Back, the public attribute, the keys and what a closed popup leaves in the page.
import { useEffect, useState, type ReactElement } from 'react';
import { createPortal } from 'react-dom';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  BackProvider,
  Bar,
  Button,
  ConfirmDialog,
  Dialog,
  Drawer,
  Popover,
  Reader,
  SearchDialog,
  Shell,
  Tooltip,
  useBackButton,
  type OpenDetails,
} from '../src/index.ts';
import { gone, movement, names, open, parts, popup, settle, trigger, wait } from './popups.tsx';
import './rooms.css';

const nothing = (): void => undefined;
const back = async (): Promise<void> => {
  history.back();
  await wait(150);
};
/** How many entries of ours are above the page. */
const depth = (): number => {
  const state: unknown = history.state;
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the state of back-provider.tsx
  return (state as { ndPopups?: { depth: number } } | null)?.ndPopups?.depth ?? 0;
};
const start = location.href;

beforeEach(async () => {
  await page.viewport(1000, 700);
  movement('0s');
  // The page of the test, and the state of a router in it.
  history.pushState({ router: 1 }, '');
});
afterEach(async () => {
  movement('');
  await wait(100);
  expect(depth()).toBe(0);
  expect(location.href).toBe(start);
});

/** A page in the place of its list. */
function Settings(): ReactElement {
  const [shown, setShown] = useState(false);
  useBackButton(shown, () => setShown(false));
  if (!shown) return <Button onClick={() => setShown(true)}>Sound</Button>;
  return (
    <Dialog title="Volume" trigger={<Button>Volume</Button>}>
      Loud
    </Dialog>
  );
}

/** A page of an application without a `BackProvider` */
function Page(): ReactElement {
  const [shown, setShown] = useState(false);
  useBackButton(shown, () => setShown(false));
  return <Button onClick={() => setShown(!shown)}>{shown ? 'Close' : 'Sound'}</Button>;
}

/** The dialog closes, and the application goes to a new page in the same moment. */
function Router(): ReactElement {
  const [shown, setShown] = useState(false);
  return (
    <BackProvider always>
      <Dialog open={shown} onOpenChange={setShown} title="Rename" trigger={<Button>Open</Button>}>
        <Button
          onClick={() => {
            setShown(false);
            history.pushState({ router: 2 }, '', '?next');
          }}
        >
          Next page
        </Button>
      </Dialog>
    </BackProvider>
  );
}

/** One popup closes, and a different one opens. */
function Chain(): ReactElement {
  const [shown, setShown] = useState('popover');
  return (
    <BackProvider always>
      <Popover open={shown === 'popover'} onOpenChange={nothing} anchor={{ x: 10, y: 10 }} title="Filter">
        <Button onClick={() => setShown('dialog')}>More</Button>
      </Popover>
      <Dialog open={shown === 'dialog'} onOpenChange={() => setShown('')} title="Rename" />
    </BackProvider>
  );
}

const withDialog = (always: boolean): ReactElement => (
  <BackProvider always={always}>
    <div className="place">{parts['Dialog']?.({})}</div>
  </BackProvider>
);
const withTwo = (always: boolean): ReactElement => (
  <BackProvider always={always}>
    <Drawer defaultOpen title="Details">
      <Dialog title="Volume" trigger={<Button>Volume</Button>}>
        Loud
      </Dialog>
    </Drawer>
  </BackProvider>
);
const withPage = (always: boolean): ReactElement => (
  <BackProvider always={always}>
    <Settings />
  </BackProvider>
);

describe('Back', () => {
  test.each(names.filter((name) => name !== 'HoverCard'))(
    'closes a %s and stays on the page',
    async (name) => {
      const change = vi.fn<(open: boolean, details: OpenDetails) => void>();
      const entry = history.length;
      await render(
        <BackProvider always>
          {<div className="place">{parts[name]?.({ onOpenChange: change })}</div>}
        </BackProvider>,
      );
      await open(name);
      await expect.poll(depth).toBe(1);
      expect(history.state).toMatchObject({ router: 1 });
      await back();
      await gone(name);
      expect(change.mock.lastCall?.[0]).toBe(false);
      expect(change.mock.lastCall?.[1].reason).toBe('back');
      expect(history.state).toEqual({ router: 1 });
      expect(history.length - entry).toBeLessThanOrEqual(1);
    },
  );

  test('takes away the entry if the popup closes in a different way', async () => {
    const seen = vi.fn<() => void>();
    window.addEventListener('popstate', seen);
    await render(
      <BackProvider always>
        <div className="place">{parts['Dialog']?.({})}</div>
      </BackProvider>,
    );
    for (let count = 0; count < 3; count++) {
      await open('Dialog');
      await expect.poll(depth).toBe(1);
      await userEvent.keyboard('{Escape}');
      await gone('Dialog');
      await expect.poll(depth).toBe(0);
    }
    expect(history.state).toEqual({ router: 1 });
    // The router of the application must see nothing of it.
    expect(seen).not.toHaveBeenCalled();
    window.removeEventListener('popstate', seen);
  });

  test('closes the newest of two popups first', async () => {
    await render(
      <BackProvider always>
        <Drawer trigger={<Button>Open</Button>} title="Details">
          <ConfirmDialog
            trigger={<Button>Stop</Button>}
            title="Stop?"
            confirmLabel="Stop"
            onConfirm={nothing}
          />
        </Drawer>
      </BackProvider>,
    );
    await page.getByRole('button', { name: 'Open' }).click();
    await settle('Drawer');
    await page.getByRole('button', { name: 'Stop' }).click();
    await settle('ConfirmDialog');
    await expect.poll(depth).toBe(2);
    await back();
    await gone('ConfirmDialog');
    expect(document.querySelector('.nd-drawer')).not.toBeNull();
    expect(depth()).toBe(1);
    await back();
    await expect.poll(() => document.querySelector('.nd-drawer')).toBeNull();
    expect(depth()).toBe(0);
  });

  test('a page of the application in the place of its list is in the same row as a window', async () => {
    const screen = await render(
      <BackProvider always>
        <Settings />
      </BackProvider>,
    );
    await screen.getByRole('button', { name: 'Sound' }).click();
    await expect.poll(depth).toBe(1);
    await screen.getByRole('button', { name: 'Volume' }).click();
    await expect.poll(depth).toBe(2);
    await back();
    await expect.poll(() => document.querySelector('.nd-dialog')).toBeNull();
    await expect.element(screen.getByRole('button', { name: 'Volume' })).toBeVisible();
    await back();
    await expect.element(screen.getByRole('button', { name: 'Sound' })).toBeVisible();
  });

  test('a window with an address of its own takes no part, but a popup in it does', async () => {
    const screen = await render(
      <BackProvider always>
        <Dialog closeOnBack={false} title="Settings" trigger={<Button>Open</Button>}>
          <Popover trigger={<Button>More</Button>} title="Sizes">
            Small
          </Popover>
        </Dialog>
      </BackProvider>,
    );
    await screen.getByRole('button', { name: 'Open' }).click();
    await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await wait(50);
    expect(depth()).toBe(0);
    await page.getByRole('button', { name: 'More' }).click();
    await expect.poll(depth).toBe(1);
    await back();
    await expect.poll(() => document.querySelector('.nd-popover')).toBeNull();
    await expect.element(page.getByRole('dialog', { name: 'Settings' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('dialog', { name: 'Settings' })).not.toBeInTheDocument();
  });

  test('a refused closing keeps the popup and its entry', async () => {
    let refuse = true;
    const change = vi.fn<(open: boolean, details: OpenDetails) => void>((next, { cancel }) => {
      if (!next && refuse) cancel();
    });
    await render(
      <BackProvider always>
        <div className="place">{parts['Dialog']?.({ onOpenChange: change })}</div>
      </BackProvider>,
    );
    await open('Dialog');
    await expect.poll(depth).toBe(1);
    for (let count = 0; count < 2; count++) {
      await back();
      expect(popup('Dialog')).not.toBeNull();
      await expect.poll(depth).toBe(1);
    }
    refuse = false;
    await back();
    await gone('Dialog');
  });

  test('a router can go to a new page in the moment of the closing', async () => {
    const seen = vi.fn<() => void>();
    window.addEventListener('popstate', seen);
    await render(<Router />);
    await page.getByRole('button', { name: 'Open' }).click();
    await settle('Dialog');
    await expect.poll(depth).toBe(1);
    await page.getByRole('button', { name: 'Next page' }).click();
    await gone('Dialog');
    await wait(300);
    expect(location.search).toBe('?next');
    expect(history.state).toEqual({ router: 2 });
    expect(seen).not.toHaveBeenCalled();
    // Back goes to the page with the dialog, and not to an entry in the middle.
    await back();
    await wait(200);
    expect(location.href).toBe(start);
    expect(depth()).toBe(0);
    expect(history.state).toEqual({ router: 1 });
    window.removeEventListener('popstate', seen);
  });

  test('a menu that opens a dialog changes nothing in the history for a moment', async () => {
    await render(<Chain />);
    await expect.poll(depth).toBe(1);
    await settle('Popover');
    const { length } = history;
    await page.getByRole('button', { name: 'More' }).click();
    await wait(100);
    expect([depth(), history.length]).toEqual([1, length]);
    await back();
    await gone('Dialog');
  });

  test('closes the navigation of a Shell on a phone', async () => {
    await page.viewport(390, 700);
    await render(
      <BackProvider always>
        <Shell bar={<Bar brand="Files" />} rail={<Button>Home</Button>} />
      </BackProvider>,
    );
    await page.getByRole('button', { name: 'Open navigation' }).click();
    await expect.poll(depth).toBe(1);
    const rail = document.querySelector('.nd-shell-rail');
    expect(rail?.getAttribute('data-nd-popup')).toBe('drawer');
    await back();
    expect(rail?.matches(':popover-open')).toBe(false);
    expect(rail?.hasAttribute('data-nd-popup')).toBe(false);
  });

  test('an old entry after a reload goes away', async () => {
    history.pushState({ router: 1, ndPopups: { depth: 1, href: location.href, scroll: 'auto' } }, '');
    await render(<BackProvider always>Text</BackProvider>);
    await expect.poll(depth).toBe(0);
    expect(history.state).toEqual({ router: 1 });
  });

  test('a tab with only an old entry makes no move, and its mark goes away', async () => {
    history.pushState({ router: 1, ndPopups: { depth: 1, href: location.href, scroll: 'auto' } }, '');
    const cannot = vi.spyOn(window.navigation, 'canGoBack', 'get').mockReturnValue(false);
    const go = vi.spyOn(history, 'go').mockImplementation(nothing);
    try {
      await render(<BackProvider always>Text</BackProvider>);
      await wait(1300);
      expect(depth()).toBe(0);
      expect(history.state).toEqual({ router: 1 });
      expect(go).not.toHaveBeenCalled();
    } finally {
      cannot.mockRestore();
      go.mockRestore();
    }
  });

  test('a move that the browser refuses is tried one time', async () => {
    history.pushState({ router: 1, ndPopups: { depth: 1, href: location.href, scroll: 'auto' } }, '');
    const go = vi.spyOn(history, 'go').mockImplementation(nothing);
    try {
      await render(<BackProvider always>Text</BackProvider>);
      await wait(3300);
      expect(go).toHaveBeenCalledTimes(1);
      expect(history.state).toEqual({ router: 1 });
    } finally {
      go.mockRestore();
    }
  });

  test.each([false, true])('a late step goes back one time, with a new popup: %s', async (again) => {
    // The router, one more page of it, and our entry
    history.pushState({ router: 2 }, '');
    history.pushState({ router: 2, ndPopups: { depth: 1, href: location.href, scroll: 'auto' } }, '');
    // A browser finds the entry at the time of the call.
    const go = vi.spyOn(history, 'go').mockImplementation((by = 0) => {
      const { navigation } = window;
      const to = navigation.entries()[(navigation.currentEntry?.index ?? 0) + by];
      if (to) setTimeout(() => navigation.traverseTo(to.key), 1600);
    });
    const seen = vi.fn<() => void>();
    try {
      await render(
        <BackProvider always>
          <div className="place">{parts['Dialog']?.({})}</div>
        </BackProvider>,
      );
      window.addEventListener('popstate', seen);
      await wait(1200);
      if (again) await open('Dialog');
      await wait(2000);
      expect(go).toHaveBeenCalledTimes(1);
      expect(history.state).toMatchObject({ router: 2 });
      expect(seen).not.toHaveBeenCalled();
      expect(depth()).toBe(again ? 1 : 0);
      if (again) expect(popup('Dialog')).not.toBeNull();
    } finally {
      go.mockRestore();
      window.removeEventListener('popstate', seen);
    }
    if (again) {
      await back();
      await gone('Dialog');
    }
  });

  test('a page of the application gets its entry also after a move that the browser refused', async () => {
    const refuse = vi.spyOn(history, 'back').mockImplementation(nothing);
    const screen = await render(<Page />);
    try {
      await screen.getByRole('button', { name: 'Sound' }).click();
      await wait(50);
      await screen.getByRole('button', { name: 'Close' }).click();
      await wait(1300);
      expect(refuse).toHaveBeenCalledTimes(1);
      expect(history.state).toEqual({ router: 1 });
    } finally {
      refuse.mockRestore();
    }
    await screen.getByRole('button', { name: 'Sound' }).click();
    await expect.poll((): unknown => history.state).toHaveProperty('ndSheet');
    await back();
    await expect.element(screen.getByRole('button', { name: 'Sound' })).toBeVisible();
    expect(history.state).toEqual({ router: 1 });
  });

  test('the page of an application in a restored tab with one entry closes with Back', async () => {
    history.pushState({ router: 1, ndSheet: true }, '');
    const cannot = vi.spyOn(window.navigation, 'canGoBack', 'get').mockReturnValue(false);
    const { length } = history;
    const screen = await render(<Page />);
    await screen.getByRole('button', { name: 'Sound' }).click();
    await expect.poll(() => history.length).toBe(length + 1);
    cannot.mockRestore();
    await back();
    await expect.element(screen.getByRole('button', { name: 'Sound' })).toBeVisible();
    expect(history.state).toEqual({ router: 1 });
  });

  test('the page keeps its scroll place', async () => {
    await render(
      <BackProvider always>
        <div className="test-tall">
          <div className="place test-low">{parts['Dialog']?.({})}</div>
        </div>
      </BackProvider>,
    );
    window.scrollTo(0, 900);
    await open('Dialog');
    await expect.poll(depth).toBe(1);
    expect(history.scrollRestoration).toBe('manual');
    await back();
    await gone('Dialog');
    expect(window.scrollY).toBe(900);
    await expect.poll(() => history.scrollRestoration).toBe('auto');
    window.scrollTo(0, 0);
  });

  test('with a mouse, a popup makes no entry if the application does not want it', async () => {
    const { length } = history;
    await render(
      <BackProvider>
        <div className="place">{parts['Dialog']?.({})}</div>
      </BackProvider>,
    );
    await open('Dialog');
    await wait(50);
    if (matchMedia('(hover: hover)').matches) expect([depth(), history.length]).toEqual([0, length]);
    await userEvent.keyboard('{Escape}');
    await gone('Dialog');
  });

  test('`always` can change while a window is open', async () => {
    const seen = vi.fn<() => void>();
    window.addEventListener('popstate', seen);
    const screen = await render(withDialog(false));
    await open('Dialog');
    await wait(50);
    expect(depth()).toBe(0);
    for (let count = 0; count < 2; count++) {
      await screen.rerender(withDialog(true));
      await expect.poll(depth).toBe(1);
      await screen.rerender(withDialog(false));
      await expect.poll(depth).toBe(0);
      expect(popup('Dialog')).not.toBeNull();
    }
    expect(seen).not.toHaveBeenCalled();
    window.removeEventListener('popstate', seen);
    await screen.rerender(withDialog(true));
    await expect.poll(depth).toBe(1);
    await back();
    await gone('Dialog');
  });

  test('two windows keep their order when `always` changes', async () => {
    const screen = await render(withTwo(false));
    await page.getByRole('button', { name: 'Volume' }).click();
    await expect.element(page.getByText('Loud')).toBeVisible();
    await screen.rerender(withTwo(true));
    await expect.poll(depth).toBe(2);
    await back();
    await expect.poll(() => document.querySelector('.nd-dialog')).toBeNull();
    expect(document.querySelector('.nd-drawer')).not.toBeNull();
    await back();
    await expect.poll(() => document.querySelector('.nd-drawer')).toBeNull();
  });

  test('a page of the application stays open when `always` changes, and Back closes it', async () => {
    const screen = await render(withPage(false));
    await screen.getByRole('button', { name: 'Sound' }).click();
    await wait(100);
    for (const always of [true, false, true, false]) {
      await screen.rerender(withPage(always));
      await wait(300);
      await expect.element(screen.getByRole('button', { name: 'Volume' })).toBeVisible();
    }
    await back();
    await expect.element(screen.getByRole('button', { name: 'Sound' })).toBeVisible();
    expect(history.state).toEqual({ router: 1 });
  });

  test('what the pointer opened alone takes no part', async () => {
    await render(
      <BackProvider always>
        <div className="place">{parts['HoverCard']?.({})}</div>
      </BackProvider>,
    );
    trigger().focus();
    await expect.poll(() => popup('HoverCard')).not.toBeNull();
    await wait(50);
    expect(depth()).toBe(0);
    trigger().blur();
    await gone('HoverCard');
  });
});

/** The public name of each part. A menu gets it in its own file. */
const kinds: Record<string, string> = {
  Popover: 'popover',
  Combobox: 'combobox',
  Dialog: 'dialog',
  Drawer: 'drawer',
  ConfirmDialog: 'confirm',
  CommandPalette: 'search',
  Lightbox: 'lightbox',
  Tour: 'tour',
  HoverCard: 'hover-card',
};
const shown = (): (string | null)[] =>
  [...document.querySelectorAll('[data-nd-popup]')].map((part) => part.getAttribute('data-nd-popup'));

describe('data-nd-popup', () => {
  test.each(Object.entries(kinds))('a %s has it while it is open', async (name, kind) => {
    await render(
      <>
        <div className="place">{parts[name]?.({})}</div>
        <p id="after">Text</p>
      </>,
    );
    expect(shown()).toEqual([]);
    await open(name);
    expect(shown()).toEqual([kind]);
    // The attribute goes away when the closing starts, and not at its end. On a slow computer, a key needs half a second.
    movement('5000ms');
    await userEvent.keyboard('{Escape}');
    await wait(100);
    // These have a movement at the end.
    if (/^(?:Popover|Dialog|Drawer|ConfirmDialog)$/.test(name)) expect(popup(name)).not.toBeNull();
    expect(shown()).toEqual([]);
    for (const animation of document.getAnimations()) animation.finish();
    await gone(name);
  });

  test('a reader and a search have it, and a tooltip does not', async () => {
    const screen = await render(
      <Reader open onOpenChange={nothing} anchor={null} title="File">
        Text
      </Reader>,
    );
    expect(shown()).toEqual(['reader']);
    await screen.unmount();
    const next = await render(
      <SearchDialog
        open
        onOpenChange={nothing}
        label="Search"
        query=""
        onQueryChange={nothing}
        options={[]}
        onTake={nothing}
      />,
    );
    expect(shown()).toEqual(['search']);
    await next.unmount();
    await render(
      <Tooltip text="Run it again">
        <Button>Run</Button>
      </Tooltip>,
    );
    await userEvent.keyboard('{Tab}');
    await expect.element(page.getByRole('tooltip')).toBeVisible();
    expect(shown()).toEqual([]);
  });
});

/** An application with keys for the complete page. */
function Keys({ onKey, children }: { onKey: (key: string) => void; children: ReactElement }): ReactElement {
  useEffect(() => {
    const press = ({ key }: KeyboardEvent): void => onKey(key);
    window.addEventListener('keydown', press);
    return () => window.removeEventListener('keydown', press);
  }, [onKey]);
  return children;
}

describe('the keys', () => {
  test.each([
    'Popover',
    'Dialog',
    'Drawer',
    'ConfirmDialog',
    'Lightbox',
    'CommandPalette',
    'Tour',
    'Combobox',
  ])('of a %s do not reach the page', async (name) => {
    const key = vi.fn<(key: string) => void>();
    await render(
      <Keys onKey={key}>
        <div>
          <div className="place">{parts[name]?.({})}</div>
          <p id="after">Text</p>
        </div>
      </Keys>,
    );
    await open(name);
    key.mockClear();
    await userEvent.keyboard(name === 'Combobox' ? '{ArrowDown}{ArrowUp}{Escape}' : 'j{ArrowDown}{Escape}');
    await gone(name);
    expect(key).not.toHaveBeenCalled();
    await userEvent.keyboard('j');
    expect(key.mock.calls).toEqual([['j']]);
  });

  test('a combination is for the page', async () => {
    const key = vi.fn<(key: string) => void>();
    await render(
      <Keys onKey={key}>
        <div className="place">{parts['Dialog']?.({})}</div>
      </Keys>,
    );
    await open('Dialog');
    key.mockClear();
    await userEvent.keyboard('{Control>}b{/Control}');
    expect(key.mock.calls.flat()).toContain('b');
  });

  test('Escape closes only the top one, also with the focus below it', async () => {
    const key = vi.fn<(key: string) => void>();
    const first = vi.fn<() => void>();
    await render(
      <Keys onKey={key}>
        <Drawer defaultOpen title="Details" onOpenChange={first}>
          <Popover title="Filter" initialFocus={false} trigger={<Button>Filter</Button>}>
            Text
          </Popover>
        </Drawer>
      </Keys>,
    );
    await settle('Drawer');
    await page.getByRole('button', { name: 'Filter' }).click();
    await expect.poll(shown).toEqual(['drawer', 'popover']);
    expect(document.querySelector('.nd-popover')?.contains(document.activeElement)).toBe(false);
    key.mockClear();
    await userEvent.keyboard('{Escape}');
    await expect.poll(shown).toEqual(['drawer']);
    expect(first).not.toHaveBeenCalled();
    await userEvent.keyboard('{Escape}');
    await expect.poll(shown).toEqual([]);
    expect(key).not.toHaveBeenCalled();
  });
});

type Method = (type: string, listener: unknown, options?: boolean | { capture?: boolean }) => void;

/** Counts the listeners on the window, the document and the visual part of the window. */
function countListeners(): { all: () => string[]; stop: () => void } {
  const live = new Map<string, number>();
  const undo: (() => void)[] = [];
  const targets: [string, EventTarget | null][] = [
    ['window', window],
    ['document', document],
    ['html', document.documentElement],
    ['body', document.body],
    ['view', window.visualViewport],
  ];
  const ids = new WeakMap<object, number>();
  let last = 0;
  for (const [name, target] of targets) {
    if (!target) continue;
    for (const [method, by] of [
      ['addEventListener', 1],
      ['removeEventListener', 0],
    ] as const) {
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- called with the target
      const real = target[method] as Method;
      // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the same function with a count
      (target as unknown as Record<string, Method>)[method] = (type, listener, options) => {
        const capture = typeof options === 'object' ? options.capture === true : options === true;
        if (listener instanceof Object) {
          const id = ids.get(listener) ?? ++last;
          ids.set(listener, id);
          const key = `${name} ${type} ${String(capture)} ${String(id)}`;
          if (by) live.set(key, 1);
          else live.delete(key);
        }
        real.call(target, type, listener, options);
      };
      undo.push(() => Reflect.deleteProperty(target, method));
    }
  }
  return {
    all: () => [...live.keys()].map((key) => key.replace(/ \d+$/, '')),
    stop: () => undo.forEach((each) => each()),
  };
}

describe('a closed popup', () => {
  test.each([
    'Popover',
    'Dialog',
    'Drawer',
    'ConfirmDialog',
    'Lightbox',
    'CommandPalette',
    'HoverCard',
    'Tour',
  ])('%s has no nodes and no listeners', async (name) => {
    // React listens on an element from its first portal on, and never stops.
    const first = await render(createPortal('', document.body));
    await first.unmount();
    const count = countListeners();
    try {
      await render(
        <BackProvider always>
          <div className="place">{parts[name]?.({})}</div>
          <p id="after">Text</p>
        </BackProvider>,
      );
      await wait(20);
      const before = count.all().toSorted();
      const nodes = document.querySelectorAll('body *').length;
      // BackProvider listens, one time for the page, and so do all hover cards together.
      const known =
        name === 'HoverCard'
          ? /popstate|pagehide|document (?:pointerover|pointerout|pointerdown|wheel) /
          : /popstate|pagehide/;
      expect(before.filter((each) => !known.test(each))).toEqual([]);
      expect(document.querySelector('.nd-positioner, .nd-modal, .nd-backdrop')).toBeNull();
      await open(name);
      await userEvent.keyboard('{Escape}');
      await gone(name);
      trigger().blur();
      await wait(100);
      expect(count.all().toSorted()).toEqual(before);
      expect(document.querySelectorAll('body *').length).toBe(nodes);
    } finally {
      count.stop();
    }
  });
});
