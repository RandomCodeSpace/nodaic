import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Dialog, say, Theme } from '../src/index.ts';
import { movement, wait } from './popups.tsx';
import { expectNoFaults, setLook } from './setup.ts';

let end: () => void = vi.fn<() => void>();

function Say({ text = 'Nothing to do', name = 'Clean up' }: { text?: string; name?: string }): ReactElement {
  return (
    <Button
      onClick={(event) => {
        end = say(event.currentTarget, text);
      }}
    >
      {name}
    </Button>
  );
}

const button = (name = 'Clean up') => page.getByRole('button', { name });
const bubble = (): HTMLElement | null => document.querySelector('.nd-say');
const boxOf = (element: Element | null): DOMRect => element?.getBoundingClientRect() ?? new DOMRect();
/** Puts the button at a place of the window. */
const at = (place: string) => (element: HTMLElement | null) => {
  if (element) element.style.cssText = `position: fixed; ${place}`;
};
const corner = { position: { x: 5, y: 5 } };

beforeEach(async () => {
  setLook('paper', 'light');
  movement('0s');
  await page.viewport(600, 500);
});
afterEach(() => {
  end();
  movement('');
});

test('says the result at the control, and takes no focus and no press', async () => {
  const below = vi.fn<() => void>();
  await render(
    <>
      <div ref={at('inset: 200px auto auto 200px')}>
        <Say />
      </div>
      <button type="button" ref={at('inset: 100px 0 auto 0; height: 100px')} onClick={below}>
        Below
      </button>
    </>,
  );
  await button().click();
  await expect.element(page.getByRole('status')).toHaveTextContent('Nothing to do');
  await expect.element(button()).toHaveFocus();
  const [from, box] = [boxOf(button().element()), boxOf(bubble())];
  expect(from.top - box.bottom).toBeCloseTo(6, 0);
  expect(Math.abs(box.left + box.width / 2 - from.left - from.width / 2)).toBeLessThanOrEqual(1);
  await expectNoFaults(document.querySelector('[role=status]') ?? undefined);
  document
    .elementFromPoint(box.left + 5, box.top + 5)
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  expect(below).toHaveBeenCalledOnce();
});

test('the region is there before the text, and the second bubble takes the place of the first', async () => {
  await render(
    <>
      <Say />
      <Say name="Save" text="Saved" />
    </>,
  );
  document.querySelector('[role=status]')?.remove();
  await button().click();
  await expect.poll(bubble).not.toBeNull();
  const region = document.querySelector('[role=status]');
  await button('Save').click();
  expect(document.querySelectorAll('.nd-say')).toHaveLength(1);
  expect(bubble()?.textContent).toBe('Saved');
  // A screen reader knows this region already.
  expect(document.querySelector('[role=status]')).toBe(region);
  end();
  expect(bubble()).toBeNull();
});

test('goes away by itself, but not while the pointer is on it', async () => {
  await render(
    <div ref={at('inset: 200px auto auto 200px')}>
      <Say text="Done" />
    </div>,
  );
  await button().click();
  await expect.poll(bubble).not.toBeNull();
  const box = boxOf(bubble());
  await userEvent.hover(document.documentElement, { position: { x: box.left + 10, y: box.top + 10 } });
  await wait(3200);
  expect(bubble()).not.toBeNull();
  await userEvent.hover(document.documentElement, corner);
  await wait(1000);
  expect(bubble()).not.toBeNull();
  await expect.poll(bubble, { timeout: 2000 }).toBeNull();
  // Without the pointer
  await button().click();
  await userEvent.hover(document.documentElement, corner);
  await expect.poll(bubble, { timeout: 1000 }).not.toBeNull();
  await expect.poll(bubble, { timeout: 4000 }).toBeNull();
  // The waits alone need more than four seconds.
}, 20_000);

test('stays in the window, follows its control, and stays if the control goes away', async () => {
  const screen = await render(
    <div ref={at('inset: 2px 2px auto auto')}>
      <Say text={'A long result that needs more than one line. '.repeat(3)} />
    </div>,
  );
  await button().click();
  await expect.poll(bubble).not.toBeNull();
  const box = boxOf(bubble());
  const from = boxOf(button().element());
  expect(box.right).toBeLessThanOrEqual(592);
  // There is no room above.
  expect(box.top).toBeGreaterThanOrEqual(from.bottom);
  await page.viewport(400, 500);
  await expect.poll(() => boxOf(bubble()).right).toBeLessThanOrEqual(392);
  const last = boxOf(bubble());
  await screen.unmount();
  window.dispatchEvent(new Event('resize'));
  expect(boxOf(bubble()).left).toBe(last.left);
});

test('works in a dialog, and has the look of the theme around the control', async () => {
  await render(
    <Theme look="transit" scheme="dark">
      <Dialog defaultOpen title="Settings">
        <Say />
      </Dialog>
    </Theme>,
  );
  await expect.element(page.getByRole('dialog')).toBeVisible();
  await button().click();
  // `getByRole` finds it only if the dialog does not hide it.
  await expect.element(page.getByRole('status')).toHaveTextContent('Nothing to do');
  expect(getComputedStyle(bubble() ?? document.body).backgroundColor).toBe('rgb(38, 43, 47)');
  const box = boxOf(bubble());
  expect(bubble()?.checkVisibility()).toBe(true);
  expect(box.width).toBeGreaterThan(40);
  await expect.element(page.getByRole('dialog')).toBeVisible();
});

test('an application in JavaScript can give nothing', () => {
  expect(() => say(null, 'Saved')()).not.toThrow();
  expect(() => say(document.createElement('div'), 'Saved')()).not.toThrow();
  expect(bubble()).toBeNull();
});
