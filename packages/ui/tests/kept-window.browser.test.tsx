// `Dialog` with `keepMounted`: a closed window keeps its content in the page.
import { memo, StrictMode, useEffect, useState, version, type ReactElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Dialog, Popover, TextInput } from '../src/index.ts';
import { wait } from './popups.tsx';
import './behind.css';
import { setLook } from './setup.ts';

const keeps = !version.startsWith('18');
const nothing = (): void => undefined;
let draws = 0;
let live = 0;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
  draws = 0;
  live = 0;
});

const draw = (): void => {
  draws += 1;
};
const Rows = memo(function Rows(): ReactElement {
  draw();
  useEffect(() => {
    live += 1;
    return () => {
      live -= 1;
    };
  }, []);
  return (
    <div id="box" className="test-scrolls">
      {Array.from({ length: 300 }, (_, row) => (
        <p key={row}>
          <button type="button">Row {row}</button>
        </p>
      ))}
    </div>
  );
});

function Example({ auto = false, onClosed }: { auto?: boolean; onClosed?: () => void }): ReactElement {
  const [open, setOpen] = useState(false);
  const [other, setOther] = useState(false);
  const [, again] = useState(0);
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>
        Open
      </button>
      <button type="button" onClick={() => setOther(!other)}>
        Other
      </button>
      <button type="button" onClick={() => again((count) => count + 1)}>
        Draw
      </button>
      <Dialog
        header={false}
        aria-label="Settings"
        keepMounted
        open={open}
        onOpenChange={setOpen}
        {...(onClosed ? { onClosed } : undefined)}
      >
        {(close) => (
          <>
            {close}
            <TextInput aria-label="Name" />
            {/* oxlint-disable-next-line jsx-a11y/no-autofocus -- the test is about it */}
            <input aria-label="Second" autoFocus={auto} />
            <Popover aria-label="Hint" trigger={<button type="button">More</button>}>
              <button type="button">In the hint</button>
            </Popover>
            <Rows />
          </>
        )}
      </Dialog>
      <Dialog open={other} onOpenChange={setOther} title="Other window">
        Words
      </Dialog>
    </>
  );
}
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`no ${selector}`);
  return element;
};
const isOpen = (): boolean => document.querySelector('[data-nd-popup="dialog"]') !== null;
const press = (name: string): void =>
  [...document.querySelectorAll('button')].find((button) => button.textContent === name)?.click();
async function enter(field = 'Name'): Promise<void> {
  find('button').focus();
  press('Open');
  await expect.element(page.getByRole('textbox', { name: field })).toHaveFocus();
}
async function leave(): Promise<void> {
  await userEvent.keyboard('{Escape}');
  await expect.poll(isOpen).toBe(false);
  await expect.element(page.getByRole('button', { name: 'Open' })).toHaveFocus();
}

const popover = (): Element | null => document.querySelector('[data-nd-popup="popover"]');
const withHint = (shown: boolean, unsaved = false): ReactElement => (
  <Dialog header={false} aria-label="Settings" keepMounted open={shown} onOpenChange={nothing}>
    {(close) => (
      <>
        {close}
        <Popover aria-label="Hint" unsaved={unsaved} trigger={<button type="button">More</button>}>
          <button type="button">In the hint</button>
        </Popover>
      </>
    )}
  </Dialog>
);

test('before its first opening, nothing of it is in the page', async () => {
  await render(<Example />);
  expect(document.querySelector('.nd-dialog')).toBeNull();
  expect(draws).toBe(0);
});

describe.runIf(keeps)('with React 19.2', () => {
  test('closed, it is hidden, has no effects, no name and no stop, and React does not draw it', async () => {
    await render(<Example />);
    await enter();
    expect([draws, live]).toEqual([1, 1]);
    const window = find('.nd-dialog');
    await leave();
    expect(find('.nd-dialog')).toBe(window);
    expect(window.getClientRects()).toHaveLength(0);
    expect(find('.nd-backdrop').getClientRects()).toHaveLength(0);
    expect(document.querySelector('[data-nd-popup], [data-nd-behind]')).toBeNull();
    expect(page.getByRole('dialog').elements()).toHaveLength(0);
    expect(live).toBe(0);
    press('Draw');
    await wait(100);
    expect(draws).toBe(1);
    for (let count = 0; count < 5; count += 1) {
      await userEvent.keyboard('{Tab}');
      expect(window.contains(document.activeElement)).toBe(false);
    }
  });

  test('the next opening makes nearly no element, and all is where the person left it', async () => {
    await render(<Example />);
    await enter();
    await userEvent.fill(page.getByRole('textbox', { name: 'Name' }), 'A draft');
    find('#box').scrollTop = 420;
    await wait(100);
    // The words stay, so it does not ask.
    await leave();
    const old = new Set(document.querySelectorAll('*'));
    await enter();
    const made = [...document.querySelectorAll('*')].filter((element) => !old.has(element));
    expect(made.length).toBeLessThanOrEqual(4);
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveValue('A draft');
    expect(find('#box').scrollTop).toBe(420);
    expect([draws, live]).toEqual([1, 1]);
    // The content has a close button, so the window adds none.
    expect(document.querySelector('.nd-modal-close')).toBeNull();
    await leave();
  });

  test('it opens as the last window of the page', async () => {
    await render(<Example />);
    await enter();
    await leave();
    press('Other');
    await expect.poll(isOpen).toBe(true);
    press('Open');
    await expect.element(page.getByRole('textbox', { name: 'Name' })).toHaveFocus();
    const { left, top } = find('[aria-label="Name"]').getBoundingClientRect();
    expect(document.elementFromPoint(left + 5, top + 5)?.closest('.nd-dialog')).toBe(
      find('[aria-label="Settings"]'),
    );
    const other = [...document.querySelectorAll('.nd-dialog')].find((one) =>
      one.textContent.includes('Words'),
    );
    expect(other?.closest('[data-nd-behind]')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => other?.closest('[data-nd-behind]')).toBeNull();
    expect(other?.contains(document.activeElement)).toBe(true);
    await userEvent.keyboard('{Escape}');
    await expect.poll(isOpen).toBe(false);
  });

  test('the focus starts at the same field each time, also with `autoFocus`', async () => {
    await render(<Example auto />);
    await enter('Second');
    await leave();
    await enter('Second');
    await leave();
  });

  test('a popover in it closes with it, and one with words that are not saved is above it again', async () => {
    const inHint = page.getByRole('button', { name: 'In the hint' });
    const screen = await render(withHint(true));
    await page.getByRole('button', { name: 'More' }).click();
    await expect.element(inHint).toHaveFocus();
    await screen.rerender(withHint(false));
    expect(document.querySelector('[data-nd-behind]')).toBeNull();
    await screen.rerender(withHint(true));
    await expect.poll(isOpen).toBe(true);
    expect(popover()).toBeNull();
    await screen.rerender(withHint(true, true));
    await page.getByRole('button', { name: 'More' }).click();
    await screen.rerender(withHint(false, true));
    await screen.rerender(withHint(true, true));
    await expect.element(inHint).toBeVisible();
    expect(popover()?.closest('[data-nd-behind]')).toBeNull();
    await inHint.click();
    await screen.rerender(withHint(true));
    await userEvent.keyboard('{Escape}');
    await expect.poll(popover).toBeNull();
    expect(isOpen()).toBe(true);
  });

  test('says each closing one time, also in the strict mode of React', async () => {
    const closed = vi.fn();
    await render(
      <StrictMode>
        <Example onClosed={closed} />
      </StrictMode>,
    );
    for (const count of [1, 2]) {
      await enter();
      await leave();
      await expect.poll(() => closed.mock.calls.length).toBe(count);
    }
  });
});

test.runIf(!keeps)('with React 18, the content is new at each opening', async () => {
  await render(<Example />);
  await enter();
  await leave();
  expect(document.querySelector('.nd-dialog')).toBeNull();
  await enter();
  expect(draws).toBe(2);
});
