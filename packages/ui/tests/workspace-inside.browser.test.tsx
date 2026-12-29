// A workspace in the content of a different one, as in an application that keeps some documents in the page.
import { Profiler, StrictMode, useRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, RailButton, usePanelStand, Workspace, type WorkspaceChange } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import { body, handle, hold, still, type Screen } from './workspace-tools.ts';
import './workspace-inside.css';

type Name = 'Report' | 'Plan';
type Hiding = 'hidden' | 'inert' | 'skipped';
type OnChange = (name: Name, open: boolean, change: WorkspaceChange) => void;

const names: readonly Name[] = ['Report', 'Plan'];

function Stand({ name }: { name: string }): ReactElement {
  return <output aria-label={name}>{usePanelStand()}</output>;
}

const lines = Array.from({ length: 80 }, (_, index) => <p key={index}>Line {index}</p>);

function Document({ name, onChange }: { name: Name; onChange?: OnChange | undefined }): ReactElement {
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
        expanded,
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
                <Document name={name} onChange={onChange} />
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
    expect(text.closest('[inert]')).not.toBeNull();
    expect(sidebar?.closest('[inert]')).not.toBeNull();
    expect(document.querySelector('h1')?.closest('[inert]')).not.toBeNull();
    const top = document.elementFromPoint(20, 400);
    expect(element('Report', 'panel').contains(top)).toBe(true);
    await expectNoFaults();
    await page.viewport(1500, 800);
    await expect.poll(() => wide('Report', 'panel')).toBe(1500);
    await press(screen, 'Expand Report');
    expect(sidebar?.closest('[inert]')).toBeNull();
    expect(text.closest('[inert]')).toBeNull();
    expect([main.scrollTop, sidebar?.scrollTop]).toEqual([400, 200]);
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

describe('Back on a phone', () => {
  test('closes the open sidebar, and leaves no entry', async () => {
    await page.viewport(420, 800);
    const change = vi.fn();
    const screen = await render(<Desk onSide={change} />);
    await press(screen, 'Folders from Report');
    await expect.poll(hasEntry).toBe(true);
    change.mockClear();
    history.back();
    await expect.poll(openWindows).toEqual([]);
    expect(change).toHaveBeenCalledExactlyOnceWith(false, { reason: 'back' });
    await expect.element(screen.getByRole('button', { name: 'Folders from Report' })).toHaveFocus();
    // Closed in a different way, its entry goes too.
    await press(screen, 'Folders from Report');
    await expect.poll(hasEntry).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(hasEntry).toBe(false);
  });

  test.each([false, true])('closes the newest first, with the panel in an inner one: %s', async (inner) => {
    await page.viewport(420, 800);
    const screen = await render(<Both inner={inner} />);
    const opener = screen.getByRole('button', { name: 'Open the notes' });
    await press(screen, 'Folders');
    await expect.poll(hasEntry).toBe(true);
    await opener.click();
    const sheet = screen.getByRole('dialog', { name: 'Notes' });
    await expect.poll(openWindows).toEqual(['Folders', 'Notes']);
    // Only the newest one is in use.
    await expect.element(sheet).toHaveFocus();
    expect(opener.element().closest('[inert]')).not.toBeNull();
    await settled();
    history.back();
    await expect.poll(openWindows).toEqual(['Folders']);
    await expect.element(opener).toHaveFocus();
    expect(screen.container.querySelector('main')?.closest('[inert]')).not.toBeNull();
    await expect.poll(hasEntry).toBe(true);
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
    expect(
      document.querySelectorAll('[inert="nd"]:not(.nd-workspace-place, .nd-workspace-sidebar)'),
    ).toHaveLength(0);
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
    expect(sidebar?.closest('[inert]')).toBeNull();
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await userEvent.keyboard('{Escape}');
    expect(change).not.toHaveBeenCalled();
    const text = screen.getByRole('textbox', { name: 'Text of Plan' });
    await text.click();
    call('Show Report');
    await settled();
    expect(wide('Report', 'panel')).toBe(1600);
    expect(sidebar?.closest('[inert]')).not.toBeNull();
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
    await expect.poll(hasEntry).toBe(true);
    call('Show Plan');
    await expect.poll(hasEntry).toBe(false);
    expect(document.querySelectorAll('[inert="nd"]:not(.nd-workspace *)')).toHaveLength(0);
    expect(element('Plan', '').parentElement?.closest('[inert]')).toBeNull();
    const text = screen.getByRole('textbox', { name: 'Text of Plan' });
    await text.click();
    await userEvent.keyboard('{Escape}');
    await expect.element(text).toHaveFocus();
    expect(change).not.toHaveBeenCalled();
    body('Report').scrollTop = 0;
    const show = screen.getByRole('button', { name: 'Show Report' });
    await show.click();
    await expect.element(screen.getByRole('dialog', { name: 'Details of Report' })).toBeVisible();
    await expect.poll(hasEntry).toBe(true);
    const sheet = element('Report', 'place');
    expect(sheet.contains(document.activeElement)).toBe(false);
    expect(show.element().closest('[inert]')).not.toBeNull();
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
    await expect.poll(hasEntry).toBe(true);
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

test.each([false, true])('20 changes leave no listener and no entry, strict: %s', async (strict) => {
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
  expect(document.querySelectorAll('[inert="nd"]').length).toBeGreaterThan(0);
  await userEvent.keyboard('{Escape}');
  await settled();
  call('Show Report');
  await settled();
  await userEvent.keyboard('{Escape}');
  await expect.poll(hasEntry).toBe(false);
  await settled();
  expect(listeners()).toEqual(start);
  expect(document.querySelectorAll('.nd-workspace-column[inert], .nd-workspace-side[inert]')).toHaveLength(0);
  await screen.unmount();
});
