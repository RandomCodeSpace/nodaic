// A history of any length: pages come in and go out, and the text of the reader never moves.
import { StrictMode, createRef, useEffect, useState, type ReactElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { ConversationPagesControl } from '../src/index.ts';
import {
  App,
  find,
  isAtEnd,
  item,
  items,
  numbers,
  picture,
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
  type Item,
} from './history.tsx';
import { expectNoFaults } from './setup.ts';

afterEach(() => {
  vi.restoreAllMocks();
});

test('opens at the end, and nothing scrolls in a picture', async () => {
  await page.viewport(700, 600);
  const from = new Server(5000);
  const places: number[] = [];
  const stop = watchPictures(() => {
    const last = document.querySelector('#m4999');
    if (last?.checkVisibility({ visibilityProperty: true })) places.push(Math.round(topOf(last)));
  });
  await render(<App read={from.read} />);
  await expect.poll(() => rows().length).toBe(24);
  await quiet(from);
  await stop();
  expect(places.length).toBeGreaterThan(5);
  expect(new Set(places).size).toBe(1);
  expect(isAtEnd()).toBe(true);
  expect(numbers()).toEqual(Array.from({ length: 24 }, (_, at) => 4976 + at));
  // The next page is ready, and it is not in the page.
  expect(from.asked).toEqual(['end', 'before m4976']);
  await expectNoFaults();
});

test('a short history fills the window, and a small one reads one time', async () => {
  await page.viewport(700, 600);
  const from = new Server(3);
  const screen = await render(<App read={from.read} start={<p>The first message</p>} />);
  await expect.poll(() => rows().length).toBe(3);
  await quiet(from);
  expect(from.asked).toEqual(['end']);
  await expect.element(page.getByText('The first message')).toBeVisible();
  await screen.unmount();
  // The server gives only two items at a time.
  const slow = new Server(100);
  await render(<App read={(request) => slow.read({ ...request, limit: 2 })} />);
  await expect.poll(() => view().scrollHeight).toBeGreaterThan(view().clientHeight);
  await quiet(slow);
  expect(rows().length).toBeLessThan(24);
  expect(isAtEnd()).toBe(true);
});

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

const inOrder = (): boolean => {
  const all = numbers();
  return all.every((number, at) => number === (all[0] ?? 0) + at);
};

/** Looks for one message, also in the other direction. */
const look = (all: readonly Item[]): string | null => {
  const [first, last] = [all[0]?.number ?? 0, all.at(-1)?.number ?? 0];
  return first > 900 ? 'older' : last < 900 ? 'newer' : 'm900';
};

describe('a jump', () => {
  const Chat = createRef<ConversationPagesControl<Item>>;

  test('goes to an old message at once, lights it, and gives it the focus', async () => {
    await page.viewport(700, 600);
    const from = new Server(5000);
    const control = Chat();
    await render(<App read={from.read} control={control} />);
    await quiet(from);
    expect(await control.current?.goTo('m1234')).toBe(true);
    const row = find('#m1234');
    await expect.poll(() => Math.abs(topOf(row) - 12)).toBeLessThanOrEqual(1);
    expect(document.activeElement).toBe(row);
    await expect
      .poll(() => row.querySelector('[data-nd-flash]') ?? row.closest('[data-nd-flash]'))
      .not.toBeNull();
    expect(from.asked).toContain('around m1234');
    expect(inOrder()).toBe(true);
    // The reader goes on in both directions.
    await wait(1000);
    const stop = watchRow(row);
    await quiet(from);
    expect(await stop()).toBeLessThan(0.1);
    await scroll(3000);
    await quiet(from);
    await scroll(3000);
    await quiet(from);
    expect(inOrder()).toBe(true);
    expect(numbers().at(-1)).toBeGreaterThan(1259);
    await expectNoFaults();
  });

  test('reads page after page if the server has no direct way, and the reader can stop it', async () => {
    await page.viewport(700, 600);
    const from = new Server(1000);
    from.around = false;
    const control = Chat();
    await render(<App read={from.read} control={control} />);
    await quiet(from);
    expect(await control.current?.goTo('m640')).toBe(true);
    await expect.poll(() => Math.abs(topOf(find('#m640')) - 12)).toBeLessThanOrEqual(1);
    expect(from.asked.filter((ask) => ask.startsWith('before')).length).toBeLessThanOrEqual(9);
    expect(await control.current?.goTo(look)).toBe(true);
    await expect.poll(() => Math.abs(topOf(find('#m900')) - 12)).toBeLessThanOrEqual(1);
    expect(await control.current?.goTo(() => null)).toBe(false);
    expect(await control.current?.goTo('nowhere')).toBe(false);
    // The person presses "Stop".
    from.time = 100;
    const asked = control.current?.goTo('m1');
    await page.getByRole('button', { name: 'Stop' }).click();
    expect(await asked).toBe(false);
    expect(find('#m900')).toBeTruthy();
    // A turn of the wheel is also a wish to stop.
    const other = control.current?.goTo('m1');
    await scroll(-100);
    expect(await other).toBe(false);
    // A newer jump ends the older one.
    const [old, next] = [control.current?.goTo('m1'), control.current?.goTo('m880')];
    expect(await old).toBe(false);
    expect(await next).toBe(true);
  }, 20_000);

  test('Home goes to the first message, and End to the newest one', async () => {
    await page.viewport(700, 600);
    const from = new Server(700);
    const change = vi.fn<(atEnd: boolean) => void>();
    await render(<App read={from.read} onAtEndChange={change} start={<p>The first message</p>} />);
    await quiet(from);
    view().focus();
    await userEvent.keyboard('{Home}');
    await expect.poll(() => numbers()[0]).toBe(0);
    await quiet(from);
    expect(view().scrollTop).toBe(0);
    await expect.element(page.getByText('The first message')).toBeVisible();
    expect(change).toHaveBeenLastCalledWith(false);
    await userEvent.keyboard('{End}');
    await expect.poll(() => numbers().at(-1)).toBe(699);
    await quiet(from);
    expect(isAtEnd()).toBe(true);
    expect(change).toHaveBeenLastCalledWith(true);
    expect(document.activeElement).toBe(view());
  });

  test('the button to the end drops the old pages', async () => {
    await page.viewport(700, 600);
    const from = new Server(3000);
    const control = Chat();
    await render(<App read={from.read} control={control} />);
    await quiet(from);
    await control.current?.goTo('m100');
    await userEvent.click(page.getByRole('button', { name: 'Go to the newest message' }));
    await expect.poll(isAtEnd).toBe(true);
    await expect.poll(() => numbers().at(-1)).toBe(2999);
    expect(rows().length).toBeLessThanOrEqual(24);
    expect(document.activeElement).toBe(view());
  });
});

describe('the newest items', () => {
  test('come in at the end, and the reader follows them', async () => {
    await page.viewport(700, 600);
    const from = new Server(200);
    const screen = await render(<App read={from.read} live={items(198, 200)} rest={<p>Working</p>} />);
    await quiet(from);
    expect(isAtEnd()).toBe(true);
    for (let end = 201; end < 206; end += 1) {
      await screen.rerender(<App read={from.read} live={items(198, end)} rest={<p>Working</p>} />);
      await picture();
      expect(isAtEnd()).toBe(true);
    }
    // Old ones leave this list, and they are a part of the history.
    await screen.rerender(<App read={from.read} live={items(204, 206)} rest={<p>Working</p>} />);
    expect(numbers().at(-1)).toBe(205);
    expect(inOrder()).toBe(true);
    // The reader goes away from the end, and nothing moves.
    await scroll(-300);
    const row = seen();
    const stop = watchRow(row);
    await screen.rerender(<App read={from.read} live={items(204, 220)} rest={<p>Working</p>} />);
    await wait(200);
    expect(await stop()).toBeLessThan(0.1);
    expect(from.asked[0]).toBe('end');
  });

  test('with a gap after a lost connection, the list reads the end again', async () => {
    await page.viewport(700, 600);
    const from = new Server(200);
    const screen = await render(<App read={from.read} live={items(198, 200)} />);
    await quiet(from);
    from.total = 260;
    await screen.rerender(<App read={from.read} live={items(255, 260)} />);
    await quiet(from);
    expect(inOrder()).toBe(true);
    expect(numbers().at(-1)).toBe(259);
    expect(isAtEnd()).toBe(true);
    // An item that the server never gives does not make an endless loop.
    const asked = from.asked.length;
    await screen.rerender(<App read={from.read} live={[item(9000)]} />);
    await quiet(from);
    expect(from.asked.length).toBeLessThan(asked + 4);
    expect(numbers().at(-1)).toBe(9000);
  });
});

test('after `reload`, items that went away are not there, and the place stays', async () => {
  await page.viewport(700, 600);
  const from = new Server(400);
  const control = createRef<ConversationPagesControl<Item>>();
  await render(<App read={from.read} control={control} />);
  await quiet(from);
  await scroll(-2500);
  await quiet(from);
  const row = seen();
  const next = `m${String(Number(row.id.slice(1)) + 1)}`;
  from.gone = new Set([next, 'm390', 'm395']);
  const stop = watchRow(row);
  control.current?.reload();
  await quiet(from);
  expect(await stop()).toBeLessThan(0.1);
  expect(document.querySelector(`#${next}`)).toBeNull();
  // The first row in view is gone too.
  from.gone.add(row.id);
  control.current?.reload();
  await quiet(from);
  expect(document.querySelector(`#${row.id}`)).toBeNull();
  expect(rows().length).toBeGreaterThan(5);
});

test('coming back shows the same row at the same place', async () => {
  await page.viewport(700, 600);
  const from = new Server(3000);
  const control = createRef<ConversationPagesControl<Item>>();
  let screen = await render(<App read={from.read} memory="one" control={control} />);
  await quiet(from);
  await control.current?.goTo('m500');
  await wait(1100);
  await scroll(-333);
  await quiet(from);
  const [row, top] = [seen().id, topOf(seen())];
  // A different conversation, and back.
  await screen.rerender(<App read={from.read} memory="two" control={control} />);
  await quiet(from);
  expect(isAtEnd()).toBe(true);
  await screen.rerender(<App read={from.read} memory="one" control={control} />);
  await quiet(from);
  expect(Math.abs(topOf(find(`#${row}`)) - top)).toBeLessThan(1);
  control.current?.toEnd();
  await expect.poll(isAtEnd).toBe(true);
  await screen.unmount();
  screen = await render(<App read={from.read} memory="one" />);
  await quiet(from);
  expect(isAtEnd()).toBe(true);
});

describe('a server with a fault', () => {
  test('the person can try again at each place', async () => {
    await page.viewport(700, 600);
    const from = new Server(300);
    from.fails = true;
    await render(<App read={from.read} />);
    const again = page.getByRole('button', { name: 'Try again' });
    await expect.element(again).toBeVisible();
    from.fails = false;
    await again.click();
    await expect.poll(() => rows().length).toBe(24);
    await quiet(from);
    from.fails = true;
    // The page that was ready comes in, and the next one fails.
    await scroll(-900);
    await scroll(-9000);
    await scroll(-9000);
    await expect.element(again).toBeVisible();
    const asked = from.asked.length;
    await quiet(from);
    expect(from.asked.length).toBe(asked);
    from.fails = false;
    await again.click();
    await quiet(from);
    expect(inOrder()).toBe(true);
    await expectNoFaults();
  });

  test('an old answer after a change of the conversation has no effect', async () => {
    await page.viewport(700, 600);
    const [slow, quick] = [new Server(900), new Server(50)];
    slow.time = 200;
    const screen = await render(<App read={slow.read} memory="slow" />);
    await screen.rerender(<App read={quick.read} memory="quick" />);
    await wait(400);
    expect(numbers().at(-1)).toBe(49);
    expect(slow.signals.every(({ aborted }) => aborted)).toBe(true);
  });
});

describe('what the reader reads never moves', () => {
  /** Two rows of three get their real height later: first a small one, then the real one, then one more line. */
  const Late = ({ number }: { number: number }): ReactElement | null => {
    const [height, setHeight] = useState(10);
    useEffect(() => {
      const timers = [
        setTimeout(() => setHeight(40 + ((number * 37) % 160)), 30 + ((number * 13) % 200)),
        setTimeout(() => setHeight(60 + ((number * 53) % 90)), 260 + ((number * 17) % 200)),
      ];
      return () => timers.forEach((timer) => clearTimeout(timer));
    }, [number]);
    return number % 3 === 0 ? null : (
      <div ref={(element) => element?.style.setProperty('height', `${String(height)}px`)}>Picture</div>
    );
  };
  const late = (number: number): ReactElement => <Late number={number} />;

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
    /** In each picture, how far a row went that was also in the picture before. */
    const steps: number[] = [];
    let last = new Map<string, number>();
    const stop = watchPictures(() => {
      const now = new Map(
        rows()
          .filter((row) => topOf(row) > -50 && topOf(row) < 384)
          .map((row) => [row.id, topOf(row)]),
      );
      const both = [...now].find(([id]) => last.has(id));
      if (both) steps.push(both[1] - (last.get(both[0]) ?? 0));
      last = now;
    });
    for (let turn = 0; turn < 40; turn += 1) await userEvent.wheel(view(), { delta: { y: -120 } });
    await still();
    await quiet(from);
    await stop();
    expect(numbers()[0]).toBeLessThan(2950);
    // The reader goes up, so each row goes down, and never by more than some turns of the wheel.
    expect(Math.min(...steps)).toBeGreaterThan(-1);
    expect(Math.max(...steps)).toBeLessThan(500);
    expect(inOrder()).toBe(true);
  }, 20_000);

  test('when the width changes', async () => {
    await page.viewport(700, 600);
    const from = new Server(1000);
    await render(
      <App read={from.read} extra={() => <p>{'A line that is longer than a small window. '.repeat(4)}</p>} />,
    );
    await quiet(from);
    await scroll(-1500);
    await quiet(from);
    const row = seen();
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

test('in the strict mode of React, it works the same', async () => {
  await page.viewport(700, 600);
  const from = new Server(500);
  await render(
    <StrictMode>
      <App read={from.read} />
    </StrictMode>,
  );
  await quiet(from);
  expect(isAtEnd()).toBe(true);
  await scroll(-2000);
  await quiet(from);
  expect(inOrder()).toBe(true);
  expect(rows().length).toBeGreaterThan(24);
});
