// The page behind a window: it has no `inert`, so each of these must stay right.
import { useState, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Dialog, Drawer, Popover, Row, RowList, TextInput, Workspace } from '../src/index.ts';
import { putBehind } from '../src/components/behind.ts';
import { wait } from './popups.tsx';
import './behind.css';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

const nothing = (): void => undefined;
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
};
/** What has the focus: its name, also in a shadow root. */
function focus(): string {
  let { activeElement: active } = document;
  while (active?.shadowRoot?.activeElement) active = active.shadowRoot.activeElement;
  if (!active || active === document.body) return 'nothing';
  return active.getAttribute('aria-label') ?? (active.id || (active.textContent ?? ''));
}
async function walk(keys: string, times: number): Promise<string[]> {
  const names: string[] = [];
  for (let press = 0; press < times; press += 1) {
    await userEvent.keyboard(keys);
    await wait(20);
    names.push(focus());
  }
  return names;
}
const named = (tag: string, name: string): HTMLElement => {
  const element = document.createElement(tag);
  element.setAttribute('aria-label', name);
  return element;
};
/** Two buttons in a shadow root */
const shadow = (host: HTMLElement | null): void => {
  if (host && !host.shadowRoot)
    host.attachShadow({ mode: 'open' }).append(named('button', 'Shadow 1'), named('button', 'Shadow 2'));
};
const back = '{Shift>}{Tab}{/Shift}';

/** A page with controls before and after the window, one of them above its shade. */
function Page({ children, start = true }: { children?: ReactNode; start?: boolean }): ReactElement {
  const [open, setOpen] = useState(start);
  return (
    <>
      <main>
        <button type="button" onClick={() => setOpen(true)}>
          Open
        </button>
        <input aria-label="Behind" />
        <div className="test-long">Long</div>
        <button type="button" id="high" className="test-high">
          High
        </button>
        <input aria-label="Last behind" />
      </main>
      <Dialog open={open} onOpenChange={setOpen} title="Window">
        {children ?? (
          <>
            <TextInput aria-label="One" />
            <TextInput aria-label="Two" />
          </>
        )}
      </Dialog>
    </>
  );
}
const inWindow = (): boolean => find('[data-nd-popup]').contains(document.activeElement);
const ready = (): Promise<void> => expect.poll(inWindow).toBe(true);

describe('the focus', () => {
  test('goes round in the window with Tab, and with Shift and Tab', async () => {
    await render(<Page />);
    await expect.poll(focus).toBe('One');
    expect(await walk('{Tab}', 4)).toEqual(['Two', 'Close', 'One', 'Two']);
    expect(await walk(back, 4)).toEqual(['One', 'Close', 'Two', 'One']);
  });

  test('stays in the window after a press between its controls', async () => {
    await render(<Page />);
    await expect.poll(focus).toBe('One');
    await userEvent.click(find('.nd-modal-title'));
    for (const keys of ['{Tab}', back, back, '{Tab}']) {
      await walk(keys, 1);
      expect(inWindow()).toBe(true);
    }
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
    await walk('{Tab}', 1);
    expect(inWindow()).toBe(true);
  });

  test('goes through a shadow root in the window', async () => {
    await render(
      <Page>
        <div ref={shadow} />
        <TextInput aria-label="One" />
        <div ref={shadow} />
      </Page>,
    );
    await expect.poll(focus).toBe('One');
    const all = ['Shadow 1', 'Shadow 2', 'Close', 'Shadow 1', 'Shadow 2', 'One'];
    expect(await walk('{Tab}', 6)).toEqual(all);
    expect(await walk(back, 6)).toEqual([...all.slice(0, 5).toReversed(), 'One']);
  });

  test.each(['first', 'last', 'only'])('goes round with a frame that is the %s stop', async (place) => {
    const frame = <iframe title="Frame" id="frame" sandbox="allow-same-origin" srcDoc="<input id=inner>" />;
    await render(
      <Page>
        {place === 'last' ? <TextInput aria-label="One" /> : null}
        {frame}
        {place === 'first' ? <TextInput aria-label="One" /> : null}
      </Page>,
    );
    await ready();
    await expect.poll(() => find('iframe') instanceof HTMLIFrameElement).toBe(true);
    await wait(100);
    const seen = new Set<string>();
    for (const keys of ['{Tab}', back])
      for (let press = 0; press < 8; press += 1) {
        await userEvent.keyboard(keys);
        await wait(30);
        expect(document.querySelector('main')?.contains(document.activeElement)).toBe(false);
        seen.add(focus());
      }
    expect(seen).toContain('frame');
  });

  test('does not go to a part of the page that a script gives it', async () => {
    await render(<Page />);
    await expect.poll(focus).toBe('One');
    const heard: string[] = [];
    const hear = (event: Event): void => void heard.push(event.type);
    const field = find('[aria-label="One"]');
    const types = ['blur', 'focusout', 'focus', 'focusin'];
    for (const element of [field, find('main')])
      for (const type of types) element.addEventListener(type, hear);
    find('[aria-label="Behind"]').focus();
    expect(focus()).toBe('One');
    await wait(50);
    expect(focus()).toBe('One');
    expect(heard).toEqual([]);
    // The keys go on from there.
    expect(await walk('{Tab}', 1)).toEqual(['Two']);
  });

  test('comes from the bar of the browser to a stop in the window', async () => {
    await render(<Page />);
    await expect.poll(focus).toBe('One');
    // The browser takes the focus away from the page, and gives it to the first or to the last stop of the page.
    for (const [behind, stop] of [
      ['Behind', 'One'],
      ['Last behind', 'One'],
    ] as const) {
      find('[aria-label="Two"]').blur();
      window.dispatchEvent(new FocusEvent('blur'));
      find(`[aria-label="${behind}"]`).focus();
      expect(focus()).toBe(stop);
    }
  });

  test('can go to a message, and to a popup of the application', async () => {
    await render(<Page />);
    await ready();
    const own = document.createElement('div');
    own.setAttribute('data-base-ui-portal', '');
    own.append(named('button', 'Message'));
    document.body.append(own);
    find('[aria-label="Message"]').focus();
    expect(focus()).toBe('Message');
    own.remove();
  });

  test('a frame behind the window does not take it', async () => {
    await render(
      <>
        <main>
          <iframe title="Behind" sandbox="allow-same-origin" srcDoc="<input id=inner>" />
        </main>
        <Dialog defaultOpen title="Window">
          <TextInput aria-label="One" />
        </Dialog>
      </>,
    );
    await expect.poll(focus).toBe('One');
    const frame = document.querySelector('iframe');
    await expect.poll(() => frame?.contentDocument?.querySelector('input')).toBeTruthy();
    frame?.contentDocument?.querySelector('input')?.focus();
    await expect.poll(inWindow).toBe(true);
  });
});

describe('the pointer', () => {
  test.each(['left', 'right'] as const)('a press with the %s button does nothing behind', async (button) => {
    await render(<Page />);
    await ready();
    const heard: string[] = [];
    for (const type of ['pointerdown', 'mousedown', 'click', 'contextmenu'])
      find('main').addEventListener(type, () => heard.push(type));
    // The button above the shade
    const { left, top } = find('#high').getBoundingClientRect();
    expect(document.elementFromPoint(left + 5, top + 5)?.id).toBe('high');
    await userEvent.click(document.body, { button, position: { x: left + 5, y: top + 5 } });
    expect(heard).toEqual([]);
    expect(inWindow()).toBe(true);
    expect(document.querySelector('.nd-dialog')).not.toBeNull();
    // A script can press it, for example a hidden field for files.
    find('#high').click();
    expect(heard).toEqual(['click']);
  });

  test('a press on the shade closes the window and reaches nothing', async () => {
    await render(<Page />);
    await ready();
    const press = vi.fn();
    find('main').addEventListener('click', press);
    await userEvent.click(find('.nd-backdrop'), { position: { x: 20, y: 20 } });
    await expect.poll(() => document.querySelector('.nd-dialog')).toBeNull();
    expect(press).not.toHaveBeenCalled();
  });

  test('the wheel moves nothing behind', async () => {
    await render(
      <Workspace sidebar={{ label: 'Side', content: 'Side' }}>
        <div className="test-long">Long</div>
        {/* The middle of its shade is free. */}
        <Drawer defaultOpen title="Window" />
      </Workspace>,
    );
    await ready();
    const main = find('.nd-workspace-main');
    expect(main.scrollHeight).toBeGreaterThan(main.clientHeight);
    await userEvent.wheel(find('.nd-backdrop'), { delta: { y: 300 } });
    await wait(150);
    expect([main.scrollTop, window.scrollY]).toEqual([0, 0]);
  });

  test('a file that a person drops does not reach the page', async () => {
    await render(<Page />);
    await ready();
    const drop = vi.fn();
    find('main').addEventListener('drop', drop);
    const event = new DragEvent('drop', {
      bubbles: true,
      cancelable: true,
      dataTransfer: new DataTransfer(),
    });
    find('#high').dispatchEvent(event);
    expect(drop).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(true);
  });

  test('a selection that starts in the window stays in it', async () => {
    await render(<Page>Some words to select in the window</Page>);
    await ready();
    const { left, top } = find('.nd-body-content').getBoundingClientRect();
    await userEvent.dragAndDrop(find('.nd-body-content'), find('.nd-backdrop'), {
      sourcePosition: { x: 40, y: 8 },
      targetPosition: { x: 10, y: Math.round(top > 300 ? 60 : 650) },
    });
    const selection = getSelection();
    expect(left).toBeGreaterThan(0);
    for (const element of document.querySelectorAll('main, main *'))
      expect(selection?.containsNode(element, true)).toBe(false);
  });
});

const windows = (second: boolean): ReactElement => (
  <>
    <main>Page</main>
    <aside aria-hidden="true">Hidden</aside>
    <section aria-hidden="false">Shown</section>
    <Dialog open title="First" onOpenChange={nothing}>
      <Dialog open={second} title="Second" onOpenChange={nothing}>
        <TextInput aria-label="In the second" />
      </Dialog>
    </Dialog>
  </>
);

describe('a screen reader', () => {
  test('finds nothing behind the newest window, and the application keeps its own `aria-hidden`', async () => {
    const screen = await render(windows(true));
    await expect.poll(() => document.querySelectorAll('[data-nd-popup]').length).toBe(2);
    const [first, second] = document.querySelectorAll('[data-nd-popup]');
    const hidden = (): boolean[] =>
      [find('main'), find('aside'), find('section'), first, second].map(
        (element) => element?.closest('[aria-hidden="true"]') !== null,
      );
    await expect.poll(hidden).toEqual([true, true, true, true, false]);
    await expectNoFaults();
    await screen.rerender(windows(false));
    expect(hidden().slice(0, 4)).toEqual([true, true, true, false]);
    await screen.unmount();
    const plain = await render(windows(false));
    await plain.rerender(<main>Page</main>);
    expect(find('main').closest('[aria-hidden]')).toBeNull();
  });

  test('gets the own value of the application back', async () => {
    const [one, two] = [document.createElement('p'), document.createElement('p')];
    one.setAttribute('aria-hidden', 'true');
    two.setAttribute('aria-hidden', 'false');
    document.body.append(one, two);
    const ends = [putBehind([one, two], document.body), putBehind([two], document.body)];
    expect([one, two].map((part) => part.getAttribute('aria-hidden'))).toEqual(['true', 'true']);
    ends[0]?.();
    expect(two.getAttribute('aria-hidden')).toBe('true');
    ends[1]?.();
    expect([one, two].map((part) => part.getAttribute('aria-hidden'))).toEqual(['true', 'false']);
    one.remove();
    two.remove();
  });
});

describe('the keys', () => {
  test('a shortcut of the application still comes, and a list behind does nothing', async () => {
    await render(
      <>
        <RowList label="Rows">
          <Row onClick={nothing}>First row</Row>
          <Row onClick={nothing}>Second row</Row>
        </RowList>
        <Dialog defaultOpen title="Window">
          <Button>In it</Button>
        </Dialog>
      </>,
    );
    await ready();
    const press = vi.fn();
    const hear = ({ key, ctrlKey }: KeyboardEvent): void => {
      if (key === 'k' && ctrlKey) press();
    };
    window.addEventListener('keydown', hear);
    await userEvent.keyboard('{Control>}k{/Control}{ArrowDown}');
    window.removeEventListener('keydown', hear);
    expect(press).toHaveBeenCalledOnce();
    expect(inWindow()).toBe(true);
  });
});

describe('a panel that covers the content', () => {
  const panel = {
    id: 'log',
    label: 'Details',
    open: true,
    onOpenChange: nothing,
    wide: false,
    onWideChange: nothing,
    expanded: true,
    content: <button type="button">In the panel</button>,
  };

  test('Tab leaves out what is below it, and goes on in the rest of the page', async () => {
    await page.viewport(1600, 800);
    const screen = await render(
      <>
        <button type="button">Before</button>
        <Workspace panel={panel}>
          <button type="button">Below</button>
        </Workspace>
        <button type="button">After</button>
      </>,
    );
    find('button').focus();
    const all = await walk('{Tab}', 3);
    expect(all).toEqual(['Close', 'In the panel', 'After']);
    expect(await walk(back, 3)).toEqual(['In the panel', 'Close', 'Before']);
    await expectNoFaults();
    await screen.unmount();
  });
});

const both = (open: boolean): ReactElement => (
  <>
    <Popover aria-label="Hint" defaultOpen trigger={<Button>Show</Button>}>
      <button type="button">In the hint</button>
    </Popover>
    <Dialog open={open} onOpenChange={nothing} title="Window">
      <TextInput aria-label="One" />
    </Dialog>
  </>
);

test('a popover that is open below a window is out of use', async () => {
  const screen = await render(both(false));
  await expect.element(page.getByRole('button', { name: 'In the hint' })).toBeVisible();
  await screen.rerender(both(true));
  await expect.poll(focus).toBe('One');
  const hint = document.querySelector('[data-nd-popup="popover"]');
  if (hint) expect(hint.closest('[data-nd-behind]')).not.toBeNull();
});
