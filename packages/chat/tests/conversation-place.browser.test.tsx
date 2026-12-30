// Pages of a long history come in and go out, and the text of the reader never moves.
import { useEffect, useRef, type ReactElement } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  App,
  find,
  inOrder,
  isAtEnd,
  items,
  numbers,
  quiet,
  rows,
  scroll,
  seen,
  Server,
  still,
  topOf,
  view,
  wait,
  watchPictures,
  watchRow,
} from './history.tsx';

/** A turn of the wheel by a person, without its smooth way. */
function turnUp(up: number): void {
  view().dispatchEvent(new WheelEvent('wheel', { deltaY: -up, bubbles: true }));
  view().scrollTop -= up;
}

describe('the reader', () => {
  test('goes up through the pages, and the text never moves', async () => {
    await page.viewport(700, 600);
    const from = new Server(1000);
    await render(<App read={from.read} />);
    await expect.poll(() => rows().length).toBe(24);
    await quiet(from);
    let most = 0;
    for (let turn = 0; turn < 10; turn += 1) {
      const open = from.close();
      await scroll(-900);
      const row = seen();
      const stop = watchRow(row);
      open();
      await quiet(from);
      expect(await stop(), `turn ${String(turn)}, at ${row.id}`).toBeLessThan(0.1);
      most = Math.max(most, rows().length);
    }
    expect(numbers()[0]).toBeLessThan(900);
    expect(most).toBeLessThanOrEqual(200);
    const all = numbers();
    expect(all).toEqual(Array.from(all, (_, at) => (all[0] ?? 0) + at));
  }, 30_000);
});

/**
 * Two rows of three get their real height later: first a small one, then the real one, then a different one. It comes in the
 * frame, so a look after a picture never sees a height that no picture had.
 */
const Late = ({ number }: { number: number }): ReactElement | null => {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const heights: [number, number][] = [
      [30 + ((number * 13) % 200), 40 + ((number * 37) % 160)],
      [260 + ((number * 17) % 200), 60 + ((number * 53) % 90)],
    ];
    const timers = heights.map(([time, height]) =>
      setTimeout(() => {
        requestAnimationFrame(() => box.current?.style.setProperty('height', `${String(height)}px`));
      }, time),
    );
    return () => timers.forEach((timer) => clearTimeout(timer));
  }, [number]);
  return number % 3 === 0 ? null : <div ref={box}>Picture</div>;
};
const late = (number: number): ReactElement => <Late number={number} />;

describe('what the reader reads never moves', () => {
  test('while rows above and below it get their real heights', async () => {
    await page.viewport(700, 600);
    const from = new Server(3000);
    await render(<App read={from.read} extra={late} />);
    await quiet(from);
    expect(isAtEnd()).toBe(true);
    for (let turn = 0; turn < 8; turn += 1) {
      const open = from.close();
      await scroll(turn < 5 ? -1500 : 1800);
      await wait(500);
      const row = seen();
      const stop = watchRow(row);
      open();
      await quiet(from);
      await wait(350);
      expect(await stop(), `turn ${String(turn)}, at ${row.id}`).toBeLessThan(0.1);
      expect(inOrder()).toBe(true);
    }
  }, 30_000);

  test('while the wheel turns, no picture jumps', async () => {
    await page.viewport(700, 600);
    const from = new Server(3000);
    from.time = 60;
    await render(<App read={from.read} extra={late} />);
    await quiet(from);
    /**
     * In each picture, how far the rows went that were also in the picture before. If a row in view gets lower, its start or
     * the rows below it must move, so only a move of all of them is a jump.
     */
    const steps: number[] = [];
    let last = new Map<string, number>();
    const stop = watchPictures(() => {
      // Up to here, the list follows its end, and a row in view that grows moves the ones above it.
      if (view().scrollHeight - view().scrollTop - view().clientHeight < 3) {
        last.clear();
        return;
      }
      const now = new Map(
        rows()
          .filter((row) => topOf(row) + row.offsetHeight > 0 && topOf(row) < 384)
          .map((row) => [row.id, topOf(row)]),
      );
      const both = [...now].map(([id, top]) => top - (last.get(id) ?? Number.NaN)).filter(Number.isFinite);
      if (both.length > 0) steps.push(Math.max(...both));
      last = now;
    });
    // In WebKit, a turn stops the smooth way of the turn before it, so fast turns move the box only by a quarter. It needs
    // longer turns, and nobody knows how many. So the place is the end, and not a number of turns.
    const delta = { y: server.browser === 'webkit' ? -360 : -120 };
    // On the computers of CI, WebKit needed 10 to 16 seconds.
    const limit = performance.now() + 35_000;
    let heard = 0;
    view().addEventListener('wheel', () => (heard += 1), { passive: true });
    let turns = 0;
    while (turns < 40 || ((numbers()[0] ?? 0) > 2930 && performance.now() < limit)) {
      await userEvent.wheel(view(), { delta });
      turns += 1;
    }
    await still();
    await quiet(from);
    await stop();
    expect(
      numbers()[0],
      `${String(turns)} turns, ${String(turns - heard)} of them lost, now at ${seen().id}`,
    ).toBeLessThan(2950);
    // The reader goes up, so each row goes down, and never by more than some turns of the wheel.
    const least = Math.min(...steps);
    const at = steps.indexOf(least);
    expect(
      least,
      `picture ${String(at)}: ${steps.slice(Math.max(at - 4, 0), at + 4).join(' ')}`,
    ).toBeGreaterThan(-1);
    expect(Math.max(...steps)).toBeLessThan(500);
    expect(inOrder()).toBe(true);
  }, 60_000);

  test('a little above the end too, while rows and pages come in above it', async () => {
    await page.viewport(700, 600);
    const from = new Server(3000);
    from.time = 200;
    await render(<App read={from.read} rest={<p>Working</p>} />);
    await expect.poll(() => rows().length).toBe(24);
    // The page before this one comes later. The rows are low, so the start of the list is near.
    const open = from.close();
    for (const each of rows().slice(0, -3)) each.style.setProperty('zoom', '0.2');
    await wait(400);
    expect(isAtEnd()).toBe(true);
    const [row] = rows().slice(-1);
    if (!row) throw new Error('No row');
    let stop = watchRow(row);
    // Nothing changes, and a short move does not go back.
    const start = topOf(row);
    turnUp(20);
    await wait(400);
    expect(topOf(row) - start).toBe(20);
    await stop();
    // A row above the window gets a new height.
    stop = watchRow(row);
    const [above] = rows();
    above?.style.setProperty('zoom', '1');
    await wait(300);
    // A page comes in above it.
    const count = rows().length;
    view().dispatchEvent(new WheelEvent('wheel', { deltaY: -1 }));
    open();
    await expect.poll(() => rows().length).toBeGreaterThan(count);
    await quiet(from);
    // Chromium holds the text alone, and only by complete pixels.
    expect(await stop()).toBeLessThan(1);
  });

  test.each([5, 12, 28])('%i px above the end, while an answer grows and new items come in', async (up) => {
    await page.viewport(700, 600);
    const from = new Server(300);
    const change = vi.fn<(atEnd: boolean) => void>();
    const desk = (lines: number, more: number): ReactElement => (
      <App
        read={from.read}
        live={items(290, 300 + more)}
        onAtEndChange={change}
        rest={Array.from({ length: lines }, (_, line) => (
          <p key={line}>Line {line} of the answer</p>
        ))}
      />
    );
    const screen = await render(desk(1, 0));
    await quiet(from);
    expect(isAtEnd()).toBe(true);
    const row = find('#m299');
    const before = topOf(row);
    turnUp(up);
    await wait(250);
    expect(topOf(row) - before).toBeCloseTo(up, 0);
    // The reader still sees the end.
    expect(change).not.toHaveBeenCalled();
    const stop = watchRow(row);
    for (const lines of [2, 3, 8]) {
      await screen.rerender(desk(lines, 0));
      await wait(200);
    }
    await screen.rerender(desk(8, 2));
    await wait(250);
    expect(find('#m301').isConnected).toBe(true);
    expect(await stop(), 'the text of the reader moved').toBeLessThanOrEqual(1);
    expect(change).toHaveBeenLastCalledWith(false);
    // At the end again, the list follows.
    view().scrollTop = view().scrollHeight;
    await wait(200);
    expect(change).toHaveBeenLastCalledWith(true);
    await screen.rerender(desk(14, 3));
    await expect.poll(isAtEnd).toBe(true);
    expect(change).toHaveBeenCalledTimes(2);
  });

  test('when the width changes', async () => {
    await page.viewport(700, 600);
    const from = new Server(1000);
    await render(
      <App read={from.read} extra={() => <p>{'A line that is longer than a small window. '.repeat(4)}</p>} />,
    );
    await quiet(from);
    await scroll(-1500);
    await quiet(from);
    // This row is the first one in view.
    const row = seen();
    view().scrollTop += topOf(row);
    await quiet(from);
    const top = topOf(row);
    await page.viewport(420, 600);
    await quiet(from);
    expect(Math.abs(topOf(row) - top)).toBeLessThanOrEqual(1);
    await page.viewport(900, 600);
    await quiet(from);
    expect(Math.abs(topOf(row) - top)).toBeLessThanOrEqual(1);
  });
});

test('a reader who pulls the scroll bar gets the items of that place', async () => {
  await page.viewport(700, 600);
  const from = new Server(3000);
  await render(<App read={from.read} />);
  await quiet(from);
  for (let turn = 0; turn < 12; turn += 1) {
    await scroll(-3000);
    await quiet(from);
  }
  expect(numbers().at(-1)).toBeLessThan(2900);
  // The room of the pages that went out is still there.
  const high = view().scrollHeight;
  view().scrollTop = view().scrollHeight * 0.75;
  await quiet(from);
  expect(inOrder()).toBe(true);
  expect(seen().id).toBeTruthy();
  expect(topOf(seen())).toBeLessThan(300);
  expect(Math.abs(view().scrollHeight - high)).toBeLessThan(high * 0.1);
  // And to the very end.
  view().scrollTop = view().scrollHeight;
  await quiet(from);
  await scroll(4000);
  await quiet(from);
  await scroll(4000);
  await quiet(from);
  expect(numbers().at(-1)).toBe(2999);
  expect(isAtEnd()).toBe(true);
}, 25_000);

test('the memory stays small, and the focus is never lost', async () => {
  await page.viewport(700, 600);
  const from = new Server(3000);
  await render(<App read={from.read} />);
  await quiet(from);
  find('#m2999').tabIndex = -1;
  find('#m2999').focus({ preventScroll: true });
  let most = 0;
  for (let turn = 0; turn < 10; turn += 1) {
    await scroll(-3000);
    await quiet(from);
    most = Math.max(most, rows().length);
  }
  expect(most).toBeLessThanOrEqual(200);
  expect(document.querySelector('#m2999')).toBeNull();
  expect(document.activeElement).toBe(view());
  // A text that the person selected stays in the page.
  const row = seen();
  document.getSelection()?.selectAllChildren(row);
  for (let turn = 0; turn < 6; turn += 1) {
    await scroll(-3000);
    await quiet(from);
  }
  expect(row.isConnected).toBe(true);
  document.getSelection()?.removeAllRanges();
}, 25_000);
