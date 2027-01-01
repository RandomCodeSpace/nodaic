// A workspace in the content of a different one, as in an application that keeps some documents in the page.
import * as React from 'react';
import { Fragment, Profiler, StrictMode, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Dialog,
  Menu,
  MenuItem,
  ProseImage,
  RailButton,
  Tooltip,
  usePanelRoom,
  usePanelStand,
  ViewerPlace,
  Workspace,
  type WorkspaceChange,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import { body, handle, hold, still, type Screen } from './workspace-tools.ts';
import './workspace-inside.css';

type Name = 'Report' | 'Plan';
type Hiding = 'hidden' | 'inert' | 'skipped';
type OnChange = (name: Name, open: boolean, change: WorkspaceChange) => void;

const { Activity }: Partial<typeof React> = { ...React };

const names: readonly Name[] = ['Report', 'Plan'];

function Stand({ name }: { name: string }): ReactElement {
  return <output aria-label={name}>{usePanelStand()}</output>;
}

const lines = Array.from({ length: 80 }, (_, index) => <p key={index}>Line {index}</p>);

function Document({
  name,
  cover = true,
  onChange,
}: {
  name: Name;
  cover?: true | 'content' | undefined;
  onChange?: OnChange | undefined;
}): ReactElement {
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [bottom, setBottom] = useState(false);
  const fallback = useRef<HTMLButtonElement>(null);
  return (
    <Workspace
      panel={{
        id: name,
        label: `Details of ${name}`,
        open,
        expanded: expanded && cover,
        header: false,
        focusFallback: fallback,
        onOpenChange: (next, change) => {
          onChange?.(name, next, change);
          setOpen(next);
        },
        content: (
          <>
            <button type="button" onClick={() => setOpen(false)}>
              Close {name}
            </button>
            <button type="button" onClick={() => setExpanded(!expanded)}>
              Expand {name}
            </button>
            {lines}
          </>
        ),
      }}
      bottom={{ label: `Output of ${name}`, content: 'Lines', open: bottom }}
    >
      <RailButton label={`Folders from ${name}`} />
      <Stand name={`Stand in ${name}`} />
      <button type="button" ref={fallback} onClick={() => setOpen(true)}>
        Open {name}
      </button>
      <button type="button" onClick={() => setBottom(!bottom)}>
        Output of {name}
      </button>
      <p aria-live="polite">Saved</p>
      <input aria-label={`Text of ${name}`} />
      {lines}
    </Workspace>
  );
}

interface DeskProps {
  /** What a panel in full width covers. */
  cover?: true | 'content';
  hiding?: Hiding;
  onChange?: OnChange;
  onRender?: (id: string) => void;
  onSide?: (open: boolean, change: WorkspaceChange) => void;
  sideOnBack?: boolean;
}

function ignore(): void {
  // Nobody counts.
}

function Desk({
  cover,
  hiding = 'hidden',
  onChange,
  onRender = ignore,
  onSide = ignore,
  sideOnBack,
}: DeskProps): ReactElement {
  const [shown, setShown] = useState<Name>('Report');
  return (
    <Profiler id="desk" onRender={onRender}>
      <Workspace
        sidebar={{
          label: 'Folders',
          onOpenChange: onSide,
          ...(sideOnBack === undefined ? {} : { closeOnBack: sideOnBack }),
          rail: <RailButton />,
          content: (
            <>
              <RailButton />
              {names.map((name) => (
                <Button key={name} onClick={() => setShown(name)}>
                  Show {name}
                </Button>
              ))}
              {lines}
            </>
          ),
        }}
      >
        <h1>Documents</h1>
        {names.map((name) => {
          const away = name !== shown;
          return (
            <div
              key={name}
              className={`test-document${away && hiding === 'skipped' ? ' test-skipped' : ''}`}
              hidden={away && hiding === 'hidden'}
              data-away={away && hiding === 'inert' ? '' : undefined}
              ref={(node) => {
                if (node) node.toggleAttribute('inert', away && hiding === 'inert');
              }}
            >
              <Profiler id={name} onRender={onRender}>
                <Document name={name} cover={cover} onChange={onChange} />
              </Profiler>
            </div>
          );
        })}
      </Workspace>
    </Profiler>
  );
}

function element(name: Name, part: string): HTMLElement {
  const found = body(name)
    .closest('.nd-workspace')
    ?.querySelector<HTMLElement>(part ? `.nd-workspace-${part}` : ':scope');
  const own = part ? found : body(name).closest<HTMLElement>('.nd-workspace');
  if (!own) throw new Error('No part');
  return own;
}
const wide = (name: Name, part: string): number =>
  Math.round(element(name, part).getBoundingClientRect().width);
const press = (screen: Screen, name: string): Promise<void> =>
  screen.getByRole('button', { name, exact: true }).click();
/** A press that also works on a control below a sheet, as an application does it with a key. */
const call = (name: string): void => {
  const found = [...document.querySelectorAll('button')].find(({ textContent }) => textContent === name);
  found?.click();
};
const settled = (): Promise<void> => new Promise((done) => setTimeout(done, 60));
/** WebKit can need more than a second for a step in the history. */
const slow = { timeout: 5000 };
const hasEntry = (): boolean => history.state !== null && 'ndSheet' in history.state;

beforeEach(() => {
  setLook('paper', 'light');
  history.replaceState(null, '');
});

afterEach(async () => {
  vi.restoreAllMocks();
  await settled();
  await page.viewport(1024, 768);
});

describe('a workspace in a workspace', () => {
  test('a page has one main part, and the inner one fills its place', async () => {
    await page.viewport(1600, 900);
    const screen = await render(<Desk />);
    expect(screen.container.querySelectorAll('main')).toHaveLength(1);
    const main = screen.getByRole('main').element().getBoundingClientRect();
    const head = screen.getByRole('heading').element();
    const inner = element('Report', '').getBoundingClientRect();
    expect(inner.width).toBe(1280);
    expect(inner.bottom).toBeCloseTo(main.bottom, 1);
    expect(inner.top).toBeGreaterThanOrEqual(head.getBoundingClientRect().bottom);
    await press(screen, 'Open Report');
    await still();
    await expectNoFaults();
  });

  test.each([1600, 1280, 1000, 700, 390])('the page has no scroll bar at %i px', async (size) => {
    await page.viewport(size, 700);
    const screen = await render(<Desk />);
    const { documentElement: root } = document;
    const fits = (): void => {
      expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
      expect(root.scrollHeight).toBeLessThanOrEqual(root.clientHeight);
      const main = screen.container.querySelector('main');
      expect(main?.scrollHeight).toBe(main?.clientHeight);
    };
    fits();
    await press(screen, 'Output of Report');
    fits();
    await press(screen, 'Open Report');
    await still();
    fits();
    call('Expand Report');
    await settled();
    fits();
  });

  test('the sidebar of the outer one counts for the panel of the inner one', async () => {
    await page.viewport(1300, 800);
    const screen = await render(<Desk />);
    await press(screen, 'Open Report');
    // The sidebar is a rail now, and the person wants both.
    await press(screen, 'Open navigation');
    await still();
    const stand = screen.getByRole('status', { name: 'Stand in Report' });
    await expect.element(stand).toHaveTextContent('beside');
    expect(wide('Report', 'panel')).toBe(Math.round(980 * 0.52));
    const line = handle(screen, 'Details of Report');
    await expect.element(line).toHaveAttribute('aria-valuemax', '600');
    // 560 and 768 are more than 1300.
    handle(screen, 'Folders').focus();
    await userEvent.keyboard('{End}');
    expect(element('Report', 'place').dataset['place']).toBe('sheet');
    expect(document.querySelector('output')?.textContent).toBe('sheet');
    await page.viewport(1328, 800);
    await expect.poll(() => element('Report', 'place').dataset['place']).toBe('beside');
    expect(wide('Report', 'panel')).toBe(388);
  });

  test('a panel covers all of the outer one, and nothing below it moves', async () => {
    await page.viewport(1600, 900);
    const screen = await render(<Desk />);
    const main = element('Report', 'main');
    const sidebar = screen.container.querySelector('.nd-workspace-sidebar .nd-workspace-scroll');
    if (sidebar) sidebar.scrollTop = 200;
    const text = screen.getByRole('textbox', { name: 'Text of Report' }).element();
    await press(screen, 'Open Report');
    await still();
    main.scrollTop = 400;
    if (text instanceof HTMLElement) text.focus({ preventScroll: true });
    const before = [wide('Report', 'column'), main.scrollTop, sidebar?.scrollTop];
    call('Expand Report');
    await expect.poll(() => wide('Report', 'panel')).toBe(1600);
    const box = element('Report', 'panel').getBoundingClientRect();
    expect([box.x, box.y, box.height]).toEqual([0, 0, 900]);
    expect([wide('Report', 'column'), main.scrollTop, sidebar?.scrollTop]).toEqual(before);
    // The focus was below it.
    expect(element('Report', 'panel').contains(document.activeElement)).toBe(true);
    expect(text.closest('[inert], [data-nd-behind]')).not.toBeNull();
    expect(sidebar?.closest('[inert], [data-nd-behind]')).not.toBeNull();
    expect(document.querySelector('h1')?.closest('[inert], [data-nd-behind]')).not.toBeNull();
    const top = document.elementFromPoint(20, 400);
    expect(element('Report', 'panel').contains(top)).toBe(true);
    await expectNoFaults();
    await page.viewport(1500, 800);
    await expect.poll(() => wide('Report', 'panel')).toBe(1500);
    await press(screen, 'Expand Report');
    expect(sidebar?.closest('[inert], [data-nd-behind]')).toBeNull();
    expect(text.closest('[inert], [data-nd-behind]')).toBeNull();
    expect([main.scrollTop, sidebar?.scrollTop]).toEqual([400, 200]);
  });

  test('with `content`, a panel covers only the inner one, and the sidebar stays in use', async () => {
    await page.viewport(1600, 900);
    const change = vi.fn();
    const screen = await render(<Desk cover="content" onChange={change} />);
    await press(screen, 'Open Report');
    await still();
    const main = element('Report', 'main');
    main.scrollTop = 400;
    await still();
    const before = [wide('Report', 'column'), main.scrollTop];
    const changes: MutationRecord[] = [];
    const watch = new MutationObserver((records) => changes.push(...records));
    watch.observe(main, { subtree: true, childList: true, attributes: true, characterData: true });
    const sizes = vi.fn();
    const sized = new ResizeObserver(sizes);
    for (const one of [main, ...main.children]) sized.observe(one);
    await still();
    sizes.mockClear();
    const side = screen.getByRole('button', { name: 'Show Plan' });
    const sideElement = side.element();
    if (sideElement instanceof HTMLElement) sideElement.focus();
    call('Expand Report');
    await expect.poll(() => wide('Report', 'panel')).toBe(1280);
    const box = element('Report', 'panel').getBoundingClientRect();
    expect(box.x).toBe(320);
    expect(box.bottom).toBeCloseTo(900, 3);
    // The focus stays in the sidebar, and its keys are not for the panel.
    await expect.element(side).toHaveFocus();
    expect(sideElement.closest('[inert], [data-nd-behind]')).toBeNull();
    expect(main.closest('[inert]')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    await expectNoFaults();
    call('Expand Report');
    await expect.poll(() => wide('Report', 'panel')).toBeLessThan(700);
    call('Expand Report');
    await still();
    // Nothing in the content is new, and nothing has a different size.
    expect([wide('Report', 'column'), main.scrollTop]).toEqual(before);
    // React writes the attributes of an `input` again, because this application draws its content too.
    expect(changes.filter(({ target }) => !(target instanceof HTMLInputElement))).toHaveLength(0);
    expect(sizes).not.toHaveBeenCalled();
    watch.disconnect();
    sized.disconnect();
    // The sidebar opens a different document, and this one stays as it is.
    await side.click();
    await press(screen, 'Show Report');
    expect(wide('Report', 'panel')).toBe(1280);
    await press(screen, 'Expand Report');
    await press(screen, 'Expand Report');
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenLastCalledWith('Report', false, { reason: 'escape' });
    await expect.element(screen.getByRole('button', { name: 'Open Report' })).toHaveFocus();
    expect(main.closest('[inert]')).toBeNull();
  });

  test.each([1000, 390])('with `content`, a panel at %i px is the same as with `true`', async (size) => {
    await page.viewport(size, 800);
    const boxes: DOMRect[] = [];
    for (const cover of [true, 'content'] as const) {
      const screen = await render(<Desk cover={cover} />);
      await press(screen, 'Open Report');
      await still();
      call('Expand Report');
      await still();
      boxes.push(element('Report', 'panel').getBoundingClientRect());
      expect(element('Report', 'place').getAttribute('aria-modal')).toBe('true');
      await screen.unmount();
      await settled();
    }
    expect(boxes.map(({ x, y, width, height }) => [x, y, width, height])).toEqual([
      [0, 0, size, 800],
      [0, 0, size, 800],
    ]);
  });

  test('a panel without a head has no line above its content', async () => {
    await page.viewport(1600, 900);
    const screen = await render(<Desk />);
    await press(screen, 'Open Report');
    await still();
    const box = element('Report', 'panel');
    expect(box.querySelector('.nd-workspace-head')).toBeNull();
    expect(body('Report').getBoundingClientRect().top).toBe(box.getBoundingClientRect().top);
  });

  test('a rail button in a document opens the sidebar around it', async () => {
    await page.viewport(420, 800);
    const screen = await render(<Desk />);
    await press(screen, 'Folders from Report');
    const drawer = screen.getByRole('dialog', { name: 'Folders' });
    await expect.element(drawer).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('button', { name: 'Folders from Report' })).toHaveFocus();
    // With a rail beside the content, this button has nothing to do.
    await page.viewport(1200, 800);
    await expect.poll(() => screen.getByRole('button', { name: 'Folders from Report' }).query()).toBeNull();
  });

  test('a drag of the inner line does not draw React in the two workspaces', async () => {
    await page.viewport(1600, 900);
    const draws = vi.fn();
    const screen = await render(<Desk onRender={draws} />);
    await press(screen, 'Open Report');
    await still();
    draws.mockClear();
    const start = wide('Report', 'panel');
    const drag = hold(handle(screen, 'Details of Report'));
    for (let by = -1; by >= -60; by--) drag.move(by);
    // The observers of the page also had their time.
    await settled();
    expect(wide('Report', 'panel')).toBe(start + 60);
    expect(draws).not.toHaveBeenCalled();
    drag.end();
    await vi.waitFor(() => expect(draws).toHaveBeenCalled());
    expect(draws.mock.calls.map(([id]) => id)).not.toContain('Plan');
  });
});

const openWindows = (): string[] =>
  [...document.querySelectorAll('[role="dialog"]')].map((part) => part.getAttribute('aria-label') ?? '');

/** A button in the sidebar opens the panel, and the sidebar stays open. */
function Both({ inner = false }: { inner?: boolean }): ReactElement {
  const [open, setOpen] = useState(false);
  const panel = { id: 'both', label: 'Notes', open, onOpenChange: setOpen, content: 'Text' };
  return (
    <Workspace
      sidebar={{
        label: 'Folders',
        content: (
          // Safari gives the focus only to a button of the library after a press.
          <Button onClick={() => setOpen(true)}>Open the notes</Button>
        ),
      }}
      {...(inner ? {} : { panel })}
    >
      <RailButton label="Folders" />
      {inner ? <Workspace panel={panel} /> : null}
    </Workspace>
  );
}

/** Notices and heads of an application that stay above its text. */
const head = (place: string): ReactElement => (
  <div className="test-above" data-place={place}>
    Notice
  </div>
);

function Popups({ name }: { name: string }): ReactElement {
  return (
    <>
      <Menu trigger={<Button>Menu of {name}</Button>}>
        <MenuItem>Copy</MenuItem>
      </Menu>
      <Tooltip text={`More about ${name}`}>
        <Button>Help for {name}</Button>
      </Tooltip>
      <Dialog title={`Question of ${name}`} trigger={<Button>Ask {name}</Button>} />
    </>
  );
}

const dot = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"/>')}`;

function Layers({ expanded = false, place }: { expanded?: boolean; place?: boolean }): ReactElement {
  const [open, setOpen] = useState(expanded);
  const Around = place ? ViewerPlace : Fragment;
  return (
    <Workspace sidebar={{ label: 'Folders', rail: <RailButton />, content: <Popups name="folders" /> }}>
      {head('outer')}
      <Around>
        <Workspace
          panel={{
            id: 'layers',
            label: 'Notes',
            open,
            expanded,
            onOpenChange: setOpen,
            content: <Popups name="notes" />,
          }}
        >
          {head('inner')}
          <RailButton label="Folders" />
          <Button onClick={() => setOpen(true)}>Open the notes</Button>
          {place ? <ProseImage src={dot} alt="Sales" /> : null}
        </Workspace>
      </Around>
    </Workspace>
  );
}

/** Not at the edge itself: the corners are round, and what is behind the part shows there. */
const placesOf = (size: number): number[] => [6, size / 4, size / 2, (size * 3) / 4, size - 6];

/** The places in a part, in a grid, where something else is on top. */
function covered(part: Element | null): string[] {
  if (!part) return ['no part'];
  const { left, top, width, height } = part.getBoundingClientRect();
  // Only here, a press finds the notices of the application.
  document.documentElement.dataset['probe'] = '';
  const found = placesOf(width).flatMap((x) =>
    placesOf(height).flatMap((y) => {
      const at = document.elementFromPoint(left + x, top + y);
      // At a round corner, the element around the part answers.
      return !at || part.contains(at) || (at !== document.body && at.contains(part)) ? [] : [at.className];
    }),
  );
  delete document.documentElement.dataset['probe'];
  return found;
}

/** The popups of a part come above it. */
async function popups(screen: Screen, name: string): Promise<void> {
  await press(screen, `Menu of ${name}`);
  const menu = screen.getByRole('menu');
  await expect.element(menu).toBeVisible();
  await still();
  expect(covered(menu.element())).toEqual([]);
  await userEvent.keyboard('{Escape}');
  await expect.element(menu).not.toBeInTheDocument();
  await screen.getByRole('button', { name: `Help for ${name}` }).hover();
  const tip = screen.getByRole('tooltip');
  await expect.element(tip).toBeVisible();
  await still();
  expect(covered(tip.element())).toEqual([]);
  await press(screen, `Ask ${name}`);
  const dialog = screen.getByRole('dialog', { name: `Question of ${name}` });
  await expect.element(dialog).toBeVisible();
  await still();
  expect(covered(dialog.element())).toEqual([]);
  await userEvent.keyboard('{Escape}');
  await expect.element(dialog).not.toBeInTheDocument();
}

describe('a high z-index in the content', () => {
  test.each([
    ['beside the content', 1600, false],
    ['over all', 1600, true],
    ['as a sheet', 1000, false],
    ['as a full sheet', 420, false],
    // A window of 1280 px at 200 %
    ['as a sheet over the rail, in a place for pictures', 640, false, true],
    ['over all, in a place for pictures', 1600, true, true],
  ])('the panel is above it: %s', async (_, size, expanded, place = false) => {
    await page.viewport(size, place ? 400 : 800);
    const screen = await render(<Layers expanded={expanded} place={place} />);
    if (!expanded) await press(screen, 'Open the notes');
    const part = document.querySelector('.nd-workspace-panel');
    // Also in the middle of its movement.
    for (const animation of part?.getAnimations() ?? []) {
      animation.pause();
      animation.currentTime = 80;
      expect(covered(part)).toEqual([]);
      animation.finish();
    }
    expect(covered(part)).toEqual([]);
    await popups(screen, 'notes');
  });

  test('a picture is above the content and its panel', async () => {
    await page.viewport(1600, 800);
    const screen = await render(<Layers place />);
    await press(screen, 'Open the notes');
    await press(screen, 'Sales');
    await expect.element(screen.getByRole('dialog')).toBeVisible();
    await still();
    // The notice of the outer one is above all of its content.
    expect(new Set(covered(document.querySelector('.nd-viewer-over')))).toEqual(new Set(['test-above']));
    document.querySelector('[data-place="outer"]')?.remove();
    expect(covered(document.querySelector('.nd-viewer-over'))).toEqual([]);
  });

  test.each([
    ['beside the content', 1600, ''],
    ['over the content', 700, 'Open navigation'],
    ['as a window', 420, 'Folders'],
  ])('the sidebar is above it: %s', async (_, size, opener) => {
    await page.viewport(size, 800);
    const screen = await render(<Layers />);
    if (opener) await press(screen, opener);
    await still();
    expect(covered(document.querySelector('.nd-workspace-sidebar'))).toEqual([]);
    if (size !== 700) await popups(screen, 'folders');
  });

  // After each step of a scroll, Chromium looks what is below the pointer, from the highest layer down. With a sidebar above
  // all, it looked at each of its rows first. This was a quarter of the time of a scroll in a long conversation.
  test('beside the content, the sidebar has no layer of its own, and its handle is still above the content', async () => {
    await page.viewport(1600, 800);
    await render(<Layers />);
    const side = document.querySelector('.nd-workspace-side');
    expect(side?.getAttribute('data-place')).toBe('wide');
    expect(side && getComputedStyle(side).zIndex).toBe('auto');
    const seam = document.querySelector('.nd-workspace-sidebar > .nd-handle');
    expect(seam).not.toBeNull();
    // Its half that lies on the content
    const { right, top, height } = seam?.getBoundingClientRect() ?? new DOMRect();
    expect(right).toBeGreaterThan(side?.getBoundingClientRect().right ?? Infinity);
    for (const part of [0.1, 0.5, 0.9])
      expect(document.elementFromPoint(right - 1, top + height * part)).toBe(seam);
  });

  test('a window is above the rest of the page', async () => {
    await page.viewport(420, 800);
    const screen = await render(
      <>
        <div className="test-beside-frame">Offline</div>
        <Layers />
      </>,
    );
    const beside = document.querySelector('.test-beside-frame');
    expect(covered(beside)).toEqual([]);
    await press(screen, 'Open the notes');
    await still();
    expect(covered(document.querySelector('.nd-workspace-panel'))).toEqual([]);
    await userEvent.keyboard('{Escape}');
    await still();
    await expect.poll(() => covered(beside)).toEqual([]);
  });
});

function Room(): ReactElement {
  return <output aria-label="Room">{String(usePanelRoom())}</output>;
}

test('the application knows if a wide panel has more room', async () => {
  await page.viewport(1600, 800);
  const screen = await render(
    <Workspace sidebar={{ label: 'Folders', content: 'Inbox' }}>
      <Workspace
        panel={{ id: 'room', label: 'Notes', open: true, onOpenChange: ignore, content: <Room /> }}
      />
    </Workspace>,
  );
  const room = screen.getByRole('status', { name: 'Room' });
  await expect.element(room).toHaveTextContent('true');
  handle(screen, 'Notes').focus();
  await userEvent.keyboard('{End}');
  await expect.element(room).toHaveTextContent('false');
  await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
  await expect.element(room).toHaveTextContent('true');
  await page.viewport(1000, 800);
  await expect.element(room).toHaveTextContent('false');
});

/** Writes down what the hook says in each drawing. */
function Says({ to }: { to: boolean[] }): null {
  to.push(usePanelRoom());
  return null;
}

const panelWidth = (): number =>
  document.querySelector('.nd-workspace-place')?.getBoundingClientRect().width ?? 0;

const side = (): number =>
  Math.round(document.querySelector('.nd-workspace-side')?.getBoundingClientRect().width ?? -1);
const picture = (): Promise<unknown> => new Promise((done) => requestAnimationFrame(done));
const one = (open: boolean, onSide = ignore, own?: ReactNode): ReactElement => (
  <Workspace
    sidebar={{ label: 'Folders', rail: <RailButton />, content: <RailButton />, onOpenChange: onSide }}
  >
    {own ?? <Workspace panel={{ id: 'one', label: 'Notes', open, onOpenChange: ignore, content: 'Text' }} />}
  </Workspace>
);
const between = (open: boolean): ReactElement =>
  one(
    open,
    ignore,
    <Workspace>
      <Workspace panel={{ id: 'deep', label: 'Notes', open, onOpenChange: ignore, content: 'Text' }} />
    </Workspace>,
  );

describe('the sidebar around an inner panel in a window of 1280 px', () => {
  beforeEach(async () => {
    await page.viewport(1280, 700);
  });

  test('becomes its rail, and comes back when the panel closes', async () => {
    const change = vi.fn();
    const screen = await render(<Desk onSide={change} />);
    expect(side()).toBe(320);
    await press(screen, 'Open Report');
    expect(side()).toBe(48);
    expect(change).toHaveBeenCalledExactlyOnceWith(false, { reason: 'window' });
    await press(screen, 'Close Report');
    expect(side()).toBe(320);
    expect(change).toHaveBeenLastCalledWith(true, { reason: 'window' });
    expect(change).toHaveBeenCalledTimes(2);
  });

  test('a press on the rail wins', async () => {
    const screen = await render(<Desk />);
    await press(screen, 'Open Report');
    await press(screen, 'Open navigation');
    expect(side()).toBe(320);
    await press(screen, 'Close navigation');
    await press(screen, 'Close Report');
    await settled();
    expect(side()).toBe(48);
  });

  test('stays open from 1400 px on, and follows the window', async () => {
    await page.viewport(1400, 700);
    const drawn = vi.fn();
    const screen = await render(<Desk onRender={drawn} />);
    drawn.mockClear();
    await press(screen, 'Open Report');
    expect(side()).toBe(320);
    // The outer one has no work for it.
    expect(drawn.mock.calls.filter(([id]) => id === 'Plan')).toEqual([]);
    await page.viewport(1300, 700);
    await expect.poll(side).toBe(48);
    await page.viewport(1400, 700);
    await expect.poll(side).toBe(320);
  });

  test.each(['hidden', 'inert', 'skipped'] as const)(
    'follows only a document in view: %s',
    async (hiding) => {
      const screen = await render(<Desk hiding={hiding} />);
      await press(screen, 'Open Report');
      await press(screen, 'Open navigation');
      await press(screen, 'Show Plan');
      await settled();
      expect(side()).toBe(320);
      await press(screen, 'Show Report');
      await expect.poll(side).toBe(48);
    },
  );

  test('is a rail in the first picture if the panel is open then', async () => {
    const sizes: number[] = [];
    const done = render(one(true));
    for (let count = 0; count < 4; count += 1) {
      await picture();
      if (side() >= 0) sizes.push(side());
    }
    await done;
    expect(new Set(sizes)).toEqual(new Set([48]));
  });

  test('comes back if the inner workspace goes away with its panel open', async () => {
    const screen = await render(one(true));
    expect(side()).toBe(48);
    await screen.rerender(one(true, ignore, 'Nothing'));
    expect(side()).toBe(320);
  });

  test('also with a workspace between them', async () => {
    const screen = await render(between(false));
    expect(side()).toBe(320);
    await screen.rerender(between(true));
    expect(side()).toBe(48);
    await screen.rerender(between(false));
    expect(side()).toBe(320);
  });

  test.skipIf(!Activity)('does not open and close while an `Activity` hides all of it', async () => {
    if (!Activity) return;
    const change = vi.fn();
    const all = (mode: 'visible' | 'hidden'): ReactElement => (
      <Activity mode={mode}>{one(true, change)}</Activity>
    );
    const screen = await render(all('visible'));
    expect(change).toHaveBeenCalledExactlyOnceWith(false, { reason: 'window' });
    await screen.rerender(all('hidden'));
    await settled();
    await screen.rerender(all('visible'));
    expect(side()).toBe(48);
    await settled();
    expect(side()).toBe(48);
    expect(change).toHaveBeenCalledTimes(1);
  });
});

describe('the room of a wide panel', () => {
  const sizes = [undefined, 400, 700, 900];
  test.each([1280, 1366, 1600].flatMap((width) => sizes.map((size) => [width, size] as const)))(
    'is right in the first drawing and with each sidebar: window %i, panel %s',
    async (width, size) => {
      await page.viewport(width, 800);
      if (size) localStorage.setItem('room:panel', String(size));
      onTestFinished(() => localStorage.clear());
      const says: boolean[] = [];
      const app = (open: boolean, wider: boolean, rail: boolean): ReactElement => (
        <Workspace
          storageKey="room"
          sidebar={{
            label: 'Folders',
            content: 'Inbox',
            open,
            onOpenChange: ignore,
            ...(rail ? { rail: <RailButton /> } : {}),
          }}
          panel={{
            id: 'room',
            label: 'Notes',
            open: true,
            onOpenChange: ignore,
            wide: wider,
            onWideChange: ignore,
            content: <Says to={says} />,
          }}
        />
      );
      for (const rail of [false, true]) {
        says.length = 0;
        // Beside a panel, a window below 1400 px has only the rail at the start.
        const screen = await render(app(!rail || width >= 1400, false, rail));
        // No drawing before the right one
        expect(new Set(says).size).toBe(1);
        for (const open of [true, false, true]) {
          await screen.rerender(app(open, false, rail));
          await settled();
          const before = panelWidth();
          const said = says.at(-1);
          await screen.rerender(app(open, true, rail));
          await settled();
          expect(said, `rail ${String(rail)}, sidebar ${String(open)}`).toBe(panelWidth() > before + 0.5);
        }
        await screen.unmount();
      }
    },
  );

  test('makes no drawing in a drag', async () => {
    await page.viewport(1600, 800);
    const says: boolean[] = [];
    const screen = await render(
      <Workspace
        panel={{
          id: 'room',
          label: 'Notes',
          open: true,
          onOpenChange: ignore,
          content: <Says to={says} />,
        }}
      />,
    );
    await settled();
    says.length = 0;
    const drag = hold(handle(screen, 'Notes'));
    for (let by = -50; by >= -1000; by -= 50) drag.move(by);
    expect(says).toEqual([]);
    drag.end();
    await expect.poll(() => says.at(-1)).toBe(false);
  });
});

describe('Back on a phone', () => {
  test('closes the open sidebar, and leaves no entry', async () => {
    await page.viewport(420, 800);
    const change = vi.fn();
    const screen = await render(<Desk onSide={change} />);
    await press(screen, 'Folders from Report');
    await expect.poll(hasEntry, slow).toBe(true);
    change.mockClear();
    history.back();
    await expect.poll(openWindows).toEqual([]);
    expect(change).toHaveBeenCalledExactlyOnceWith(false, { reason: 'back' });
    await expect.element(screen.getByRole('button', { name: 'Folders from Report' })).toHaveFocus();
    // Closed in a different way, its entry goes too.
    await press(screen, 'Folders from Report');
    await expect.poll(hasEntry, slow).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(hasEntry, slow).toBe(false);
  });

  test.each([false, true])('closes the newest first, with the panel in an inner one: %s', async (inner) => {
    await page.viewport(420, 800);
    const screen = await render(<Both inner={inner} />);
    const opener = screen.getByRole('button', { name: 'Open the notes' });
    await press(screen, 'Folders');
    await expect.poll(hasEntry, slow).toBe(true);
    const button = opener.element();
    await opener.click();
    const sheet = screen.getByRole('dialog', { name: 'Notes' });
    await expect.poll(openWindows).toEqual(['Folders', 'Notes']);
    // Only the newest one is in use.
    await expect.element(sheet).toHaveFocus();
    expect(button.closest('[inert], [data-nd-behind]')).not.toBeNull();
    await settled();
    history.back();
    await expect.poll(openWindows).toEqual(['Folders']);
    await expect.element(opener).toHaveFocus();
    expect(screen.container.querySelector('main')?.closest('[inert], [data-nd-behind]')).not.toBeNull();
    await expect.poll(hasEntry, slow).toBe(true);
    // The Escape key has the same order.
    await opener.click();
    await expect.element(sheet).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.poll(openWindows).toEqual(['Folders']);
    await settled();
    history.back();
    await expect.poll(openWindows).toEqual([]);
    await settled();
    expect(hasEntry()).toBe(false);
    expect(document.querySelectorAll('[data-nd-behind]')).toHaveLength(0);
  });

  test('leaves the sidebar alone if the application wants it', async () => {
    await page.viewport(420, 800);
    const screen = await render(<Desk sideOnBack={false} />);
    await press(screen, 'Folders from Report');
    await expect.poll(openWindows).toEqual(['Folders']);
    await settled();
    expect(hasEntry()).toBe(false);
  });
});

describe.each(['hidden', 'inert', 'skipped'] as const)('a document that is away: %s', (hiding) => {
  test('beside the content, its open panel takes no key and no focus', async () => {
    await page.viewport(1600, 900);
    const change = vi.fn();
    const screen = await render(<Desk hiding={hiding} onChange={change} />);
    await press(screen, 'Open Report');
    await press(screen, 'Expand Report');
    call('Show Plan');
    await settled();
    // The panel that covers all is away too.
    const sidebar = screen.container.querySelector('.nd-workspace-sidebar');
    expect(sidebar?.closest('[inert], [data-nd-behind]')).toBeNull();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    const text = screen.getByRole('textbox', { name: 'Text of Plan' });
    await text.click();
    call('Show Report');
    await settled();
    expect(wide('Report', 'panel')).toBe(1600);
    expect(sidebar?.closest('[inert], [data-nd-behind]')).not.toBeNull();
    // The focus is not in the panel, but a key for the open panel works again.
    expect(element('Report', 'panel').contains(document.activeElement)).toBe(false);
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledExactlyOnceWith('Report', false, { reason: 'escape' });
  });

  test('a sheet leaves the page usable, and is open when the document comes back', async () => {
    await page.viewport(1000, 800);
    const change = vi.fn();
    const screen = await render(<Desk hiding={hiding} onChange={change} />);
    await press(screen, 'Open Report');
    await expect.element(screen.getByRole('dialog', { name: 'Details of Report' })).toHaveFocus();
    await expect.poll(hasEntry, slow).toBe(true);
    call('Show Plan');
    await expect.poll(hasEntry, slow).toBe(false);
    expect(document.querySelectorAll('[data-nd-behind]:not(.nd-workspace *)')).toHaveLength(0);
    expect(element('Plan', '').parentElement?.closest('[inert], [data-nd-behind]')).toBeNull();
    const text = screen.getByRole('textbox', { name: 'Text of Plan' });
    await text.click();
    await userEvent.keyboard('{Escape}');
    await expect.element(text).toHaveFocus();
    expect(change).not.toHaveBeenCalled();
    body('Report').scrollTop = 0;
    const show = screen.getByRole('button', { name: 'Show Report' }).element();
    await userEvent.click(show);
    await expect.element(screen.getByRole('dialog', { name: 'Details of Report' })).toBeVisible();
    await expect.poll(hasEntry, slow).toBe(true);
    const sheet = element('Report', 'place');
    expect(sheet.contains(document.activeElement)).toBe(false);
    expect(show.closest('[inert], [data-nd-behind]')).not.toBeNull();
    history.back();
    await vi.waitFor(() =>
      expect(change).toHaveBeenCalledExactlyOnceWith('Report', false, { reason: 'back' }),
    );
  });

  test('with two open sheets, Back closes the visible one', async () => {
    await page.viewport(1000, 800);
    const change = vi.fn();
    const screen = await render(<Desk hiding={hiding} onChange={change} />);
    await press(screen, 'Open Report');
    call('Show Plan');
    await settled();
    await press(screen, 'Open Plan');
    await expect.poll(hasEntry, slow).toBe(true);
    history.back();
    await vi.waitFor(() => expect(change).toHaveBeenCalledExactlyOnceWith('Plan', false, { reason: 'back' }));
    await settled();
    expect(hasEntry()).toBe(false);
    expect(element('Report', 'place').dataset['open']).toBe('true');
  });

  test('each document keeps its places of reading', async () => {
    await page.viewport(1600, 900);
    const screen = await render(<Desk hiding={hiding} />);
    await press(screen, 'Open Report');
    await still();
    element('Report', 'main').scrollTop = 300;
    body('Report').scrollTop = 500;
    await settled();
    call('Show Plan');
    await settled();
    call('Show Report');
    await settled();
    expect(element('Report', 'main').scrollTop).toBe(300);
    expect(body('Report').scrollTop).toBe(500);
  });

  test('a panel that closes while its document is away also says that it is gone', async () => {
    await page.viewport(1600, 900);
    const screen = await render(<Desk hiding={hiding} />);
    await press(screen, 'Open Report');
    await still();
    call('Show Plan');
    await settled();
    const text = screen.getByRole('textbox', { name: 'Text of Plan' });
    await text.click();
    call('Close Report');
    await expect.poll(() => element('Report', 'place').hidden).toBe(true);
    await expect.element(text).toHaveFocus();
  });
});

test('Escape closes the sheet while the focus is still on a control that the application hid', async () => {
  await page.viewport(1000, 800);
  const screen = await render(<Desk />);
  await press(screen, 'Open Report');
  await expect.poll(hasEntry, slow).toBe(true);
  call('Show Plan');
  await expect.poll(hasEntry, slow).toBe(false);
  const plan = screen.getByRole('button', { name: 'Open Plan', exact: true }).element();
  call('Show Report');
  await expect.poll(hasEntry, slow).toBe(true);
  // WebKit takes the focus away from a hidden control only after about 200 ms.
  const focus = vi.spyOn(document, 'activeElement', 'get').mockReturnValue(plan);
  onTestFinished(() => focus.mockRestore());
  await userEvent.keyboard('{Escape}');
  await expect.poll(hasEntry, slow).toBe(false);
});

/** A step in the history can need some seconds, so the test needs more time than one look. */
const long = { timeout: 20_000 };
test.each([false, true])('20 changes leave no listener and no entry, strict: %s', long, async (strict) => {
  await page.viewport(1000, 800);
  const add = vi.spyOn(window, 'addEventListener');
  const remove = vi.spyOn(window, 'removeEventListener');
  /** How many listeners the window has now, of the kinds that this part uses. */
  const listeners = (): Record<string, number> =>
    Object.fromEntries(
      ['keydown', 'click', 'popstate', 'scroll'].map((kind) => [
        kind,
        add.mock.calls.filter(([type]) => type === kind).length -
          remove.mock.calls.filter(([type]) => type === kind).length,
      ]),
    );
  const screen = await render(strict ? <StrictMode>{<Desk />}</StrictMode> : <Desk />);
  await settled();
  const [start, entries] = [listeners(), history.length];
  await press(screen, 'Open Report');
  call('Show Plan');
  await settled();
  await press(screen, 'Open Plan');
  await settled();
  const both = listeners();
  for (let change = 0; change < 20; change++) {
    call(change % 2 ? 'Show Plan' : 'Show Report');
    // Some changes come before the page is quiet.
    if (change % 3) await settled();
  }
  await settled();
  expect(listeners()).toEqual(both);
  // One entry for all sheets of the page.
  expect(history.length - entries).toBeLessThanOrEqual(1);
  expect(hasEntry()).toBe(true);
  expect(document.querySelectorAll('[data-nd-behind]').length).toBeGreaterThan(0);
  await userEvent.keyboard('{Escape}');
  await settled();
  call('Show Report');
  await settled();
  await userEvent.keyboard('{Escape}');
  await expect.poll(hasEntry, slow).toBe(false);
  await settled();
  expect(listeners()).toEqual(start);
  expect(document.querySelectorAll('[data-nd-behind]')).toHaveLength(0);
  await screen.unmount();
});

function Documents({ count }: { count: number }): ReactElement {
  return (
    <Workspace>
      {names.slice(0, count).map((name) => (
        <div key={name} className="test-document">
          <Document name={name} />
        </div>
      ))}
    </Workspace>
  );
}

test('the content lets its parts go only for an inner workspace that covered more than its place', async () => {
  await page.viewport(1600, 800);
  const screen = await render(<Documents count={2} />);
  const main = screen.container.querySelector('main');
  if (!main) throw new Error('No content');
  const held = (): string => getComputedStyle(main).contain;
  expect(held()).toBe('strict');
  await press(screen, 'Open Report');
  expect(held()).toBe('strict');
  await press(screen, 'Expand Report');
  expect(held()).toBe('none');
  // A second change would give all of the content a new layout.
  await press(screen, 'Expand Report');
  expect(held()).toBe('none');
  await screen.rerender(<Documents count={1} />);
  expect(held()).toBe('none');
  await screen.rerender(<Documents count={0} />);
  expect(held()).toBe('strict');
});
