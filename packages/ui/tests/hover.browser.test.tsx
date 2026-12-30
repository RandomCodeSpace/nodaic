// What the pointer opens: a Popover with `openOnHover`, and a HoverCard.
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  BackProvider,
  Button,
  Dialog,
  HoverCard,
  Popover,
  TextInput,
  type OpenDetails,
} from '../src/index.ts';
import './focus.ts';
import { corner, gone, movement, popup, wait } from './popups.tsx';
import './rooms.css';
import { expectNoFaults } from './setup.ts';

type Change = (open: boolean, details: OpenDetails) => void;
const calls = (change: ReturnType<typeof vi.fn<Change>>): unknown[] =>
  change.mock.calls.map(([next, { reason }]) => [next, reason]);

function Rail({
  onChange,
  side = 'right',
  openDelay = 100,
}: {
  onChange?: Change;
  side?: 'right' | 'bottom';
  openDelay?: number;
}): ReactElement {
  return (
    <div className="test-room">
      <Popover
        openOnHover
        side={side}
        title="Projects"
        trigger={<Button>Open</Button>}
        openDelay={openDelay}
        closeDelay={200}
        {...(onChange ? { onOpenChange: onChange } : undefined)}
      >
        <Button>First</Button>
        <TextInput aria-label="Name" />
      </Popover>
      <TextInput aria-label="Other" />
    </div>
  );
}
const button = () => page.getByRole('button', { name: 'Open', includeHidden: true });
const leave = (): Promise<void> => userEvent.hover(document.documentElement, { position: corner });
const shown = async (): Promise<void> => {
  await expect.poll(() => popup('Popover')).not.toBeNull();
};

/** The popup has an entry in the history. */
const depth = (): boolean => JSON.stringify(history.state)?.includes('ndPopups') ?? false;

const names = (): (string | undefined)[] =>
  [...document.querySelectorAll('.nd-popover-title')].map((title) => title.textContent);

const cards = (count: number): ReactElement => (
  <>
    {Array.from({ length: count }, (_, index) => (
      <HoverCard key={index} href={`#${String(index)}`} preview="Text">
        Link {index}
      </HoverCard>
    ))}
  </>
);

beforeEach(async () => {
  await page.viewport(1000, 700);
  movement('0s');
  await leave();
});
afterEach(() => movement(''));

describe('Popover with openOnHover', () => {
  test('opens after its delay, and closes after the other one', async () => {
    const change = vi.fn<Change>();
    await render(<Rail onChange={change} />);
    await button().hover();
    expect(popup('Popover')).toBeNull();
    await shown();
    // The focus stays where it was.
    expect(document.activeElement).toBe(document.body);
    await expectNoFaults();
    await leave();
    expect(popup('Popover')).not.toBeNull();
    await gone('Popover');
    expect(calls(change)).toEqual([
      [true, 'hover'],
      [false, 'hover'],
    ]);
    expect(document.activeElement).toBe(document.body);
  });

  test('a pointer that goes across the button opens nothing', async () => {
    const change = vi.fn<Change>();
    // A slow computer needs some time to move the pointer away.
    await render(<Rail onChange={change} openDelay={1500} />);
    await button().hover();
    await leave();
    await wait(1700);
    expect(change).not.toHaveBeenCalled();
  });

  test('the pointer can go into the popover and back', async () => {
    const change = vi.fn<Change>();
    await render(<Rail onChange={change} />);
    await button().hover();
    await shown();
    await page.getByRole('button', { name: 'First' }).hover();
    await wait(400);
    expect(popup('Popover')).not.toBeNull();
    await button().hover();
    await wait(400);
    expect(calls(change)).toEqual([[true, 'hover']]);
    await leave();
    await gone('Popover');
  });

  test.each([
    ['at once', 0],
    ['later', 700],
  ])('a press on the button %s keeps it open, and the next one closes it', async (_, time) => {
    const change = vi.fn<Change>();
    await render(<Rail onChange={change} />);
    await button().hover();
    await shown();
    await wait(time);
    await button().click();
    await expect.element(page.getByRole('button', { name: 'First' })).toHaveFocus();
    await leave();
    await wait(400);
    expect(popup('Popover')).not.toBeNull();
    expect(calls(change)).toEqual([[true, 'hover']]);
    await button().click();
    await gone('Popover');
    expect(change.mock.lastCall?.[1].reason).toBe('press');
    // It does not open again below the pointer that stays there.
    await wait(300);
    expect(popup('Popover')).toBeNull();
    // Leave and come back
    await leave();
    await button().hover();
    await shown();
  });

  test('a press before the delay opens it as a press', async () => {
    const change = vi.fn<Change>();
    await render(<Rail onChange={change} />);
    await button().click();
    await shown();
    await expect.element(page.getByRole('button', { name: 'First' })).toHaveFocus();
    await leave();
    await wait(400);
    expect(calls(change)).toEqual([[true, 'press']]);
    await userEvent.keyboard('{Escape}');
    await gone('Popover');
    await expect.element(button()).toHaveFocus();
  });

  test('a press in the popover keeps it open, and Escape gives the focus to the button', async () => {
    await render(<Rail />);
    await button().hover();
    await shown();
    await page.getByRole('textbox', { name: 'Name' }).click();
    await leave();
    await wait(400);
    expect(popup('Popover')).not.toBeNull();
    await userEvent.keyboard('{Escape}');
    await gone('Popover');
    await expect.element(button()).toHaveFocus();
  });

  test('takes nothing from a user who types, and Escape closes it', async () => {
    await render(<Rail />);
    const other = page.getByRole('textbox', { name: 'Other' });
    await other.click();
    await button().hover();
    await shown();
    await userEvent.keyboard('abc');
    await expect.element(other).toHaveValue('abc');
    await userEvent.keyboard('{Escape}');
    await gone('Popover');
    await expect.element(other).toHaveFocus();
    await wait(300);
    expect(popup('Popover')).toBeNull();
  });

  test('opens with the keys as without a pointer', async () => {
    await render(<Rail />);
    await userEvent.keyboard('{Tab}');
    await expect.element(button()).toHaveFocus();
    await wait(300);
    expect(popup('Popover')).toBeNull();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('button', { name: 'First' })).toHaveFocus();
  });

  test('a finger opens it with a press, and not before', async () => {
    const change = vi.fn<Change>();
    await render(<Rail onChange={change} />);
    const element = button().element();
    const { left, top } = element.getBoundingClientRect();
    const touch = (type: string): boolean =>
      element.dispatchEvent(
        new PointerEvent(type, {
          bubbles: true,
          pointerType: 'touch',
          pointerId: 5,
          isPrimary: true,
          clientX: left + 5,
          clientY: top + 5,
        }),
      );
    touch('pointerover');
    touch('pointerdown');
    await wait(300);
    expect(change).not.toHaveBeenCalled();
    touch('pointerup');
    touch('pointerout');
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
    await shown();
    await wait(400);
    expect(calls(change)).toEqual([[true, 'press']]);
  });

  test('the application can refuse it', async () => {
    const change = vi.fn<Change>((_, { cancel }) => cancel());
    await render(<Rail onChange={change} />);
    await button().hover();
    await expect.poll(() => calls(change)).toEqual([[true, 'hover']]);
    await wait(100);
    expect(popup('Popover')).toBeNull();
  });

  test('only a press gives it an entry for Back', async () => {
    await render(
      <BackProvider always>
        <Rail />
      </BackProvider>,
    );
    await button().hover();
    await shown();
    await wait(50);
    expect(depth()).toBe(false);
    await button().click();
    await expect.poll(depth).toBe(true);
    history.back();
    await gone('Popover');
    expect(depth()).toBe(false);
  });

  test('the next one opens and the last one closes', async () => {
    await render(
      <div className="test-tips">
        {['One', 'Two'].map((name) => (
          <Popover
            key={name}
            openOnHover
            openDelay={50}
            title={`List ${name}`}
            trigger={<Button>{name}</Button>}
          >
            Text
          </Popover>
        ))}
      </div>,
    );
    await page.getByRole('button', { name: 'One' }).hover();
    await expect.poll(names).toEqual(['List One']);
    await page.getByRole('button', { name: 'Two' }).hover();
    await expect.poll(names).toEqual(['List Two']);
  });
});

describe('HoverCard', () => {
  test('hundreds of them have the same listeners as one', async () => {
    const add = vi.spyOn(document, 'addEventListener');
    const more = vi.spyOn(window, 'addEventListener');
    const screen = await render(cards(1));
    add.mockClear();
    more.mockClear();
    await screen.rerender(cards(300));
    expect(add).not.toHaveBeenCalled();
    expect(more).not.toHaveBeenCalled();
    add.mockRestore();
    more.mockRestore();
  });

  test('stays open while the pointer is on the card, and is in the window', async () => {
    await page.viewport(320, 400);
    await render(
      <div className="test-room">
        <HoverCard href="#a" preview={<p>{'Many words about a file. '.repeat(8)}</p>}>
          Files
        </HoverCard>
      </div>,
    );
    await page.getByRole('link').hover();
    await expect.poll(() => popup('HoverCard')).not.toBeNull();
    const box = popup('HoverCard')?.getBoundingClientRect();
    expect(box?.left).toBeGreaterThanOrEqual(7.5);
    expect(box?.right).toBeLessThanOrEqual(312.5);
    await userEvent.hover(popup('HoverCard') ?? document.body);
    await wait(500);
    expect(popup('HoverCard')).not.toBeNull();
    await page.viewport(1000, 700);
    await leave();
    await gone('HoverCard');
  });

  test('in a dialog, it is in the dialog, and Escape closes only the card', async () => {
    await render(
      <Dialog defaultOpen title="Files">
        <HoverCard href="#a" preview="Text of the card">
          Report
        </HoverCard>
      </Dialog>,
    );
    await page.getByRole('link').hover();
    await expect.poll(() => popup('HoverCard')).not.toBeNull();
    expect(
      popup('HoverCard')?.closest('[data-base-ui-portal]')?.contains(document.querySelector('.nd-dialog')),
    ).toBe(true);
    await userEvent.keyboard('{Escape}');
    await gone('HoverCard');
    expect(document.querySelector('.nd-dialog[data-nd-popup]')).not.toBeNull();
  });
});
