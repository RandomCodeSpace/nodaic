import './setup.ts';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clockState } from '../src/components/clock.ts';
import { Button, Duration, RelativeTime, Translation } from '../src/index.ts';

const start = Date.UTC(2026, 2, 2, 9, 14, 20);
const minute = 60_000;
const hour = 60 * minute;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: start });
});

/** `document.hidden` of a page that nobody sees. */
function hide(hidden: boolean): void {
  Object.defineProperty(document, 'hidden', { value: hidden, configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}

afterEach(() => {
  Reflect.deleteProperty(document, 'hidden');
  vi.useRealTimers();
});

async function text(part: ReactElement): Promise<string> {
  const screen = await render(part);
  const result = screen.container.textContent;
  await screen.unmount();
  return result;
}

/** React writes the text after the timer. */
async function pass(time: number): Promise<void> {
  await vi.advanceTimersByTimeAsync(time);
}

describe('Duration', () => {
  test.each([
    [0, '0s', '0s'],
    [40, '0.1s', '0s'],
    [1240, '1.2s', '1s'],
    [9990, '9.9s', '9s'],
    [41_900, '41s', '41s'],
    [72_000, '1m 12s', '1m'],
    [28 * minute, '28m', '28m'],
    [125 * minute, '2h 5m', '2h'],
    [76 * hour, '3d 4h', '3d'],
    [-5, '0s', '0s'],
    [0 / 0, '0s', '0s'],
  ])('%i milliseconds', async (value, long, short) => {
    expect(await text(<Duration value={value} />)).toBe(long);
    expect(await text(<Duration value={value} short />)).toBe(short);
  });

  test.each([
    [340, '340ms'],
    [0.2, '1ms'],
    [999.7, '999ms'],
    [0, '0s'],
    [1240, '1.2s'],
  ])('shows %f in milliseconds if it must be precise', async (value, shown) => {
    expect(await text(<Duration value={value} precise />)).toBe(shown);
  });

  test('has the units and the numbers of the language', async () => {
    const durationUnits = { day: ' T', hour: ' Std', minute: ' Min', second: ' s', millisecond: ' ms' };
    const words = { locale: 'de', durationUnits };
    expect(
      await text(
        <Translation words={words}>
          <Duration value={1200} /> <Duration value={72_000} /> <Duration value={42} precise />
        </Translation>,
      ),
    ).toBe('1,2 s 1 Min 12 s 42 ms');
  });

  test('counts with one clock, and the clock stops with the last one', async () => {
    const setTimer = vi.spyOn(globalThis, 'setTimeout');
    const count = 300;
    const screen = await render(
      <>
        {Array.from({ length: count }, (_, index) => (
          <Duration key={index} since={start - index * 1000 - 340} />
        ))}
      </>,
    );
    const times = screen.container.querySelectorAll('time');
    expect(clockState()).toEqual({ waiting: count, running: true });
    const shown = (): (string | null | undefined)[] => [41, 72].map((at) => times[at]?.textContent);
    expect(shown()).toEqual(['42s', '1m']);
    setTimer.mockClear();
    await pass(1000);
    expect(shown()).toEqual(['43s', '1m']);
    await pass(9000);
    expect(shown()).toEqual(['52s', '1m']);
    // One timer for each second, and not one for each text
    expect(setTimer.mock.calls.filter(([, time]) => (time ?? 0) > 100).length).toBeLessThanOrEqual(11);
    await screen.unmount();
    expect(clockState()).toEqual({ waiting: 0, running: false });
    setTimer.mockRestore();
  });

  test('counts minutes after the first one, with one timer for each minute', async () => {
    const setTimer = vi.spyOn(globalThis, 'setTimeout');
    const screen = await render(<Duration since={start} />);
    const shown = (): string | null => screen.container.textContent;
    await pass(59_000);
    expect(shown()).toBe('59s');
    await pass(1000);
    expect(shown()).toBe('1m');
    setTimer.mockClear();
    await pass(59_000);
    expect(shown()).toBe('1m');
    await pass(1000);
    expect(shown()).toBe('2m');
    await pass(63 * minute);
    expect(shown()).toBe('1h 5m');
    expect(setTimer.mock.calls.filter(([, time]) => (time ?? 0) > 100).length).toBeLessThanOrEqual(65);
    setTimer.mockRestore();
  });

  test('stops in a hidden page, and is correct when the page shows again', async () => {
    const screen = await render(<Duration since={start} />);
    hide(true);
    expect(clockState()).toEqual({ waiting: 1, running: false });
    await pass(65_000);
    expect(screen.container.textContent).toBe('0s');
    hide(false);
    await pass(0);
    expect(screen.container.textContent).toBe('1m');
    expect(clockState().running).toBe(true);
  });

  test('a time that is complete has no clock, and a time that counts is not said', async () => {
    const screen = await render(<Duration value={1000} />);
    expect(clockState()).toEqual({ waiting: 0, running: false });
    await screen.rerender(<Duration since={start} />);
    // The role "timer" is a live region that is off.
    await expect.element(page.getByRole('timer')).toHaveTextContent('0s');
  });
});

describe('RelativeTime', () => {
  test.each([
    [0, 'now'],
    [5 * minute, '5m ago'],
    [-5 * minute, 'in 5m'],
    [3 * hour, '3h ago'],
    [30 * hour, '1d ago'],
    [6 * 24 * hour, '6d ago'],
    [9 * 24 * hour, 'Feb 21'],
    [400 * 24 * hour, 'Jan 26, 2025'],
  ])('%i milliseconds before now', async (before, result) => {
    expect(await text(<RelativeTime date={start - before} />)).toBe(result);
  });

  test('a text that is no date shows nothing and starts no clock', async () => {
    expect(await text(<RelativeTime date="soon" />)).toBe('');
    expect(clockState().waiting).toBe(0);
  });

  test('changes with the clock, and an old date has none', async () => {
    const screen = await render(<RelativeTime date={start} />);
    expect(clockState()).toEqual({ waiting: 1, running: true });
    await pass(3 * minute);
    expect(screen.container.textContent).toBe('3m ago');
    await screen.rerender(<RelativeTime date={start - 30 * 24 * hour} />);
    expect(clockState()).toEqual({ waiting: 0, running: false });
  });

  test('a press shows the full date, but not in a button', async () => {
    vi.useRealTimers();
    const press = vi.fn<() => void>();
    await render(
      <>
        <RelativeTime date={start} locale="en-GB" />
        <Button onClick={press}>
          Run <RelativeTime date={start} data-testid="inner" />
        </Button>
      </>,
    );
    await page.getByTestId('inner').click();
    expect(press).toHaveBeenCalledOnce();
    expect(document.querySelector('[role="tooltip"]')).toBeNull();
    const [first] = document.querySelectorAll('time');
    first?.click();
    await expect
      .poll(() => document.querySelector('[role="tooltip"]')?.textContent)
      .toContain('2 March 2026');
  });
});
