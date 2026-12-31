import * as React from 'react';
import { useEffect, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { nearMemory, type NearPlace } from '../src/components/near-view.ts';
import { useNearView, type NearControl, type NearListOptions } from '../src/components/use-near-view.ts';
import './near-view.css';
import { setLook } from './setup.ts';

interface Item {
  id: number;
  /** The real height, and no guess knows it. */
  height: number;
}
const real = (id: number): number => 24 + ((Math.abs(id) * 37) % 190);
const list = (from: number, to: number): Item[] =>
  Array.from({ length: to - from }, (_, at) => ({ id: from + at, height: real(from + at) }));

/** A little too small, so the end moves away when the last items come. */
const guess = ({ height }: Item): number => height - 1;

let control: NearControl;
/** How many items each drawing has. */
let draws: number[] = [];
const set = (name: string, value: number) => (element: HTMLElement | null) =>
  element?.style.setProperty(name, `${String(value)}px`);

function Entry({ item }: { item: Item }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <div className="near-item" data-id={item.id} ref={set('height', open ? item.height + 260 : item.height)}>
      <button type="button" onClick={() => setOpen(!open)}>
        Item {item.id}
      </button>
    </div>
  );
}

function List(props: Partial<NearListOptions<Item>> & { items: readonly Item[] }): ReactElement {
  const near = useNearView<Item>({ keyOf: ({ id }) => String(id), guess: () => 60, ...props });
  useEffect(() => {
    ({ control } = near);
  });
  const { first, end } = near.range;
  draws.push(end - first);
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a list that scrolls takes the keys
    <div className="near-view" tabIndex={0} ref={near.view}>
      <div ref={near.body}>
        {props.items.slice(first, end).map((item) => (
          <Entry key={item.id} item={item} />
        ))}
      </div>
    </div>
  );
}

const view = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.near-view');
  if (!found) throw new Error('No view');
  return found;
};
const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.near-item')];
const heightInPage = (): number => items().reduce((sum, one) => sum + one.getBoundingClientRect().height, 0);
const item = (id: number): HTMLElement | null => document.querySelector(`[data-id="${String(id)}"]`);
const topOf = (id: number): number =>
  (item(id)?.getBoundingClientRect().top ?? Number.NaN) - view().getBoundingClientRect().top;
const seen = (): HTMLElement[] => {
  const box = view().getBoundingClientRect();
  return items().filter((one) => {
    const { top, bottom } = one.getBoundingClientRect();
    return bottom > box.top + 1 && top < box.bottom - 1;
  });
};
const firstSeen = (): number => Number(seen()[0]?.dataset['id']);
const lastSeen = (): number => Number(seen().at(-1)?.dataset['id']);
const picture = (): Promise<unknown> => new Promise(requestAnimationFrame);
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
const rest = async (): Promise<void> => {
  await wait(260);
  await picture();
};
const turn = (y: number): Promise<void> => userEvent.wheel(view(), { delta: { y } });

/** No empty place is in view. */
function expectFull(): void {
  const box = view().getBoundingClientRect();
  const all = seen().map((one) => one.getBoundingClientRect());
  expect(all[0]?.top).toBeLessThanOrEqual(box.top + 0.5);
  for (const [at, one] of all.entries()) if (at > 0) expect(one.top).toBeCloseTo(all[at - 1]?.bottom ?? 0, 0);
  const atEnd = view().scrollHeight - view().scrollTop - view().clientHeight < 2;
  if (!atEnd) expect(all.at(-1)?.bottom).toBeGreaterThanOrEqual(box.bottom - 0.5);
}

/** How far the items in view moved in each picture. All of them must move together. */
function watch(): () => number[] {
  const steps: number[] = [];
  let last = new Map<string, number>();
  let on = true;
  const look = (): void => {
    if (!on) return;
    const now = new Map(items().map((one) => [one.dataset['id'] ?? '', one.getBoundingClientRect().top]));
    const moves = [...now].flatMap(([id, top]) => {
      const before = last.get(id);
      return before === undefined ? [] : [top - before];
    });
    if (moves.length > 0) {
      const [least, most] = [Math.min(...moves), Math.max(...moves)];
      steps.push(most - least < 1 ? (moves[0] ?? 0) : Number.NaN);
    }
    last = now;
    requestAnimationFrame(look);
  };
  look();
  return () => {
    on = false;
    return steps;
  };
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 600);
});
afterEach(() => {
  document.getSelection()?.removeAllRanges();
});

describe('a long list', () => {
  test('has only the items near the view in the page, and its bar has the size of all of them', async () => {
    await render(<List items={list(0, 5000)} />);
    await picture();
    expect(items().length).toBeLessThan(40);
    expect(firstSeen()).toBe(0);
    expectFull();
    expect(view().scrollHeight).toBeGreaterThan(5000 * 50);
    view().scrollTop = view().scrollHeight / 2;
    await rest();
    expectFull();
    expect(firstSeen()).toBeGreaterThan(1000);
    expect(items().length).toBeLessThan(40);
    // One jump comes to the real end, also with wrong guesses.
    view().scrollTop = view().scrollHeight;
    await rest();
    expect(lastSeen()).toBe(4999);
    expectFull();
  });

  test('draws little more than the view at the start, and one time if it knows the heights', async () => {
    const memory = nearMemory();
    const all = list(0, 2000);
    for (const visit of [1, 2]) {
      draws = [];
      const screen = await render(<List items={all} follow memory={memory} />);
      await rest();
      expectFull();
      expect(lastSeen()).toBe(1999);
      expect(heightInPage()).toBeGreaterThan(view().clientHeight * 1.4);
      if (visit === 2) {
        expect(heightInPage()).toBeLessThan(view().clientHeight * 1.5 + 220 * 2);
        expect(draws).toHaveLength(1);
      }
      await screen.unmount();
    }
    // The first turn of the wheel brings more, before the reader comes there.
    await render(<List items={all} follow memory={memory} />);
    await rest();
    await turn(-120);
    await rest();
    expect(heightInPage()).toBeGreaterThan(view().clientHeight * 3);
  });

  test('a list that follows its end for hours does not become longer in the page', async () => {
    const screen = await render(<List items={list(0, 20)} follow />);
    for (let count = 60; count <= 1000; count += 40)
      await screen.rerender(<List items={list(0, count)} follow />);
    await rest();
    expectFull();
    expect(lastSeen()).toBe(979);
    expect(items().length).toBeLessThan(150);
  });

  test('a wrong guess moves nothing while a person scrolls up, and the start is exact', async () => {
    // It is short, so that the way to its start does not take all the time of the test.
    await render(<List items={list(0, 120)} follow />);
    await rest();
    expect(lastSeen()).toBe(119);
    const stop = watch();
    for (let count = 0; count < 25; count += 1) {
      await turn(-120);
      await wait(20);
    }
    await rest();
    const steps = stop();
    expect(steps.filter(Number.isNaN)).toEqual([]);
    // Up is only one direction, and the way is the one of the wheel.
    expect(Math.min(...steps)).toBeGreaterThan(-0.6);
    expect(steps.reduce((all, step) => all + step, 0)).toBeGreaterThan(1000);
    expectFull();
    while (view().scrollTop > 0) {
      await turn(-3000);
      await rest();
    }
    expect([firstSeen(), Math.round(topOf(0))]).toEqual([0, 0]);
    expectFull();
  });

  test('older items come in above, and the text stays', async () => {
    const screen = await render(<List items={list(100, 160)} follow />);
    await rest();
    for (const from of [60, 0, -300]) {
      await turn(-600);
      await rest();
      const first = firstSeen();
      const top = topOf(first);
      await screen.rerender(<List items={list(from, 160)} follow />);
      await picture();
      expect(topOf(first)).toBeCloseTo(top, 0);
      await rest();
      expect(topOf(first)).toBeCloseTo(top, 0);
      expectFull();
    }
  });

  // A busy page hears late of a move, and WebKit goes on with it at the same time.
  test.each([400, -400])('a move without its event yet is not lost: %i px', async (step) => {
    const screen = await render(<List items={list(0, 300)} />);
    view().scrollTop = 6000;
    await rest();
    const [id] = seen().map((one) => Number(one.dataset['id']));
    if (id === undefined) throw new Error('No item');
    const top = topOf(id);
    view().scrollTop += step;
    await screen.rerender(<List items={list(-20, 300)} />);
    expect(topOf(id)).toBeCloseTo(top - step, 0);
    await rest();
    expect(topOf(id)).toBeCloseTo(top - step, 0);
    expectFull();
  });

  test.each([0, 60, 260])(
    'a turn of the wheel goes its complete way in a busy page: after %i ms',
    async (time) => {
      await render(<List items={list(0, 300)} follow />);
      await wait(time);
      view().addEventListener('scroll', () => {
        const end = performance.now() + 200;
        while (performance.now() < end);
      });
      await turn(-3000);
      const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
      await expect.poll(toGo, { timeout: 5000 }).toBeGreaterThan(2990);
      await rest();
      expect(toGo()).toBeGreaterThan(2990);
      expectFull();
    },
  );

  test('an item that is gone does not move the ones after it', async () => {
    const screen = await render(<List items={list(0, 300)} />);
    view().scrollTop = 6000;
    await rest();
    const [, second] = seen().map((one) => Number(one.dataset['id']));
    if (second === undefined) throw new Error('Too few items');
    const top = topOf(second);
    await screen.rerender(<List items={list(0, 300).filter(({ id }) => id < 5 || id >= second)} />);
    await rest();
    expect(topOf(second)).toBeCloseTo(top, 0);
    expectFull();
  });

  test('a new width keeps the first item in view', async () => {
    await render(<List items={list(0, 300)} />);
    view().scrollTop = 6000;
    await rest();
    const first = firstSeen();
    const top = topOf(first);
    view().style.width = '300px';
    await rest();
    expect(topOf(first)).toBeCloseTo(top, 0);
    expectFull();
  });

  test('goes to an item far away, and to the end', async () => {
    await render(<List items={list(0, 3000)} follow />);
    await rest();
    for (const id of [1500, 3, 2900, 0]) {
      expect(control.goTo(String(id), { to: 'start' })).toBe(true);
      await picture();
      expect(
        seen().some((one) => one.dataset['id'] === String(id)),
        String(id),
      ).toBe(true);
      expectFull();
      await rest();
      expect(topOf(id)).toBeGreaterThanOrEqual(-0.5);
      expect(topOf(id)).toBeLessThan(65);
    }
    expect(control.goTo('nothing')).toBe(false);
    control.toEnd();
    await picture();
    expect(lastSeen()).toBe(2999);
    expectFull();
  });

  test.each([0, 300, 2700])('the End key goes to the end, from item %i', async (id) => {
    await render(<List items={list(0, 3000)} />);
    await rest();
    control.goTo(String(id), { to: 'start' });
    await rest();
    view().focus({ preventScroll: true });
    await userEvent.keyboard('{End}');
    const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
    await expect.poll(() => lastSeen(), { timeout: 3000 }).toBe(2999);
    await rest();
    expect(toGo()).toBeLessThan(2);
    // The place is of the reader again.
    view().scrollTop -= 40;
    await rest();
    expect(toGo()).toBeCloseTo(40, -0.5);
  });

  test('puts an item at a distance from the start, and says what is in view at rest', async () => {
    await render(<List items={list(0, 3000)} />);
    await rest();
    control.goTo('1500', { to: 123 });
    expect(topOf(1500)).toBeCloseTo(123, 0);
    await rest();
    expect(topOf(1500)).toBeCloseTo(123, 0);
    const range = control.inView();
    expect(range).toEqual({ first: firstSeen(), end: lastSeen() + 1 });
    view().scrollTop += 300;
    await picture();
    expect(control.inView()).toBeUndefined();
    await rest();
    expect(control.inView()?.first).toBe(firstSeen());
  });

  test('draws one time for an item that is higher than all that the page may have', async () => {
    const high = [{ id: 0, height: 60_000 }, ...list(1, 50)];
    draws = [];
    await render(<List items={high} steps={{ most: 10 }} />);
    await rest();
    view().scrollTop = 30_000;
    await rest();
    expect(topOf(0)).toBeCloseTo(-30_000, 0);
    expect(draws.length).toBeLessThan(6);
    expectFull();
  });

  test('all items are in the page of a short list that does not scroll itself', async () => {
    const screen = await render(<List items={list(0, 200)} whole />);
    expect(items()).toHaveLength(200);
    await screen.rerender(<List items={list(0, 300)} whole />);
    expect(items()).toHaveLength(300);
    expect(control.inView()).toEqual({ first: 0, end: 300 });
  });

  test('an empty list, and a first item after it', async () => {
    const screen = await render(<List items={[]} follow />);
    control.toEnd();
    await screen.rerender(<List items={list(0, 1)} follow />);
    expect(items()).toHaveLength(1);
    await screen.rerender(<List items={[]} follow />);
    expect(items()).toHaveLength(0);
    await screen.rerender(<List items={list(0, 900)} follow />);
    await rest();
    expect(lastSeen()).toBe(899);
  });
});

const Hides = ({ hidden, ...props }: Parameters<typeof List>[0] & { hidden: boolean }): ReactElement => (
  <div hidden={hidden}>
    <List {...props} />
  </div>
);

describe('a list in a hidden box', () => {
  test('draws one time, and goes to its end when it shows', async () => {
    const all = list(0, 400);
    draws = [];
    const screen = await render(<Hides hidden items={all} follow />);
    await rest();
    expect(draws).toHaveLength(1);
    await screen.rerender(<Hides hidden items={[...all, ...list(400, 420)]} follow />);
    await rest();
    expect(draws.length).toBeLessThan(4);
    await screen.rerender(<Hides hidden={false} items={[...all, ...list(400, 420)]} follow />);
    await rest();
    expect(lastSeen()).toBe(419);
    expectFull();
  });

  test('keeps the place of the reader, also while items come above and below', async () => {
    const screen = await render(<Hides hidden={false} items={list(0, 400)} follow />);
    await rest();
    control.goTo('200', { to: 40 });
    await rest();
    expect(topOf(200)).toBeCloseTo(40, 0);
    for (const all of [list(0, 400), list(-30, 430)]) {
      await screen.rerender(<Hides hidden items={all} follow />);
      await rest();
      await screen.rerender(<Hides hidden={false} items={all} follow />);
      await rest();
      expect(topOf(200)).toBeCloseTo(40, 0);
      expectFull();
    }
  });

  test.skipIf(!('Activity' in React))('keeps the place in `Activity`, which ends the effects', async () => {
    const long = list(0, 400);
    const shown = (mode: 'visible' | 'hidden', all = long): ReactElement => (
      <React.Activity mode={mode}>
        <List items={all} follow />
      </React.Activity>
    );
    const screen = await render(shown('visible'));
    await rest();
    await screen.rerender(shown('hidden'));
    await rest();
    await screen.rerender(shown('visible', list(0, 420)));
    await rest();
    expect(lastSeen()).toBe(419);
    control.goTo('200', { to: 40 });
    await rest();
    await screen.rerender(shown('hidden'));
    await rest();
    await screen.rerender(shown('visible'));
    await rest();
    expect(topOf(200)).toBeCloseTo(40, 0);
    expectFull();
  });

  test('keeps the place also if it is hidden in the middle of a scroll', async () => {
    await render(<List items={list(0, 400)} />);
    await rest();
    control.goTo('200', { to: 40 });
    await rest();
    view().scrollTop += 2000;
    await picture();
    const [first, top] = [firstSeen(), topOf(firstSeen())];
    view().style.display = 'none';
    await rest();
    view().style.removeProperty('display');
    await rest();
    expect(topOf(first)).toBeCloseTo(top, 0);
    expectFull();
  });

  test('goes where the application says, also while nobody sees it', async () => {
    const long = list(0, 400);
    const screen = await render(<Hides hidden={false} items={long} />);
    await rest();
    await screen.rerender(<Hides hidden items={long} />);
    await rest();
    control.goTo('300', { to: 20 });
    await rest();
    await screen.rerender(<Hides hidden={false} items={long} />);
    await rest();
    expect(topOf(300)).toBeCloseTo(20, 0);
    expectFull();
  });
});

describe('a jump in a box that shows again', () => {
  /** All that the application can say, and the first or the last item that a person sees then. */
  const ways: [name: string, go: () => void, isThere: () => boolean][] = [
    ['to an item in the page', () => control.goTo('203', { to: 20 }), () => Math.abs(topOf(203) - 20) < 1],
    ['to an item far away', () => control.goTo('30', { to: 20 }), () => Math.abs(topOf(30) - 20) < 1],
    ['to the end', () => control.toEnd(), () => lastSeen() === 399],
  ];
  const cases = ways.flatMap(([name, go, isThere]) =>
    ['hidden', 'just shown'].map((when) => ({ name, go, isThere, when })),
  );
  test.each(cases)('goes $name and stays there: $when', async ({ go, isThere, when }) => {
    await render(<List items={list(0, 400)} />);
    await rest();
    control.goTo('200', { to: 40 });
    await rest();
    view().style.display = 'none';
    await rest();
    if (when === 'hidden') go();
    // A press comes between two frames. The next one runs this before the observers know the new size.
    await wait(0);
    view().style.removeProperty('display');
    await picture();
    if (when !== 'hidden') go();
    await rest();
    expect(isThere()).toBe(true);
    expectFull();
  });

  test('stays at its place without a jump', async () => {
    await render(<List items={list(0, 400)} />);
    await rest();
    control.goTo('200', { to: 40 });
    await rest();
    view().style.display = 'none';
    await rest();
    view().style.removeProperty('display');
    await rest();
    expect(topOf(200)).toBeCloseTo(40, 0);
  });
});

describe('the end of a list that follows', () => {
  test('stays in view while items come, and the first turn of the wheel stops it', async () => {
    const screen = await render(<List items={list(0, 50)} follow />);
    await rest();
    for (const end of [51, 55, 200]) {
      await screen.rerender(<List items={list(0, end)} follow />);
      await picture();
      expect(lastSeen()).toBe(end - 1);
      expectFull();
    }
    await rest();
    await turn(-10);
    await wait(260);
    const first = firstSeen();
    const top = topOf(first);
    await screen.rerender(<List items={list(0, 240)} follow />);
    await rest();
    expect(topOf(first)).toBeCloseTo(top, 0);
    await turn(20_000);
    await expect.poll(lastSeen).toBe(239);
    await rest();
    await screen.rerender(<List items={list(0, 260)} follow />);
    await picture();
    expect(lastSeen()).toBe(259);
  });

  test('does not follow the end of a part that is loaded, but the real one', async () => {
    const ends = vi.fn<(atEnd: boolean) => void>();
    const show = (end: number, isOpenEnd: boolean): ReactElement => (
      <List items={list(0, end)} follow isOpenEnd={isOpenEnd} onAtEndChange={ends} />
    );
    const screen = await render(show(100, true));
    await rest();
    expect(lastSeen()).toBe(99);
    expect(ends).toHaveBeenLastCalledWith(false);
    expect(control.place()).not.toEqual({ end: true });
    const [first, top] = [firstSeen(), topOf(firstSeen())];
    await screen.rerender(show(130, true));
    await rest();
    expect(topOf(first)).toBeCloseTo(top, 0);
    control.toEnd();
    await rest();
    expect(lastSeen()).toBe(129);
    // Now the last page is there.
    await screen.rerender(show(131, false));
    await rest();
    control.toEnd();
    await rest();
    expect(ends).toHaveBeenLastCalledWith(true);
    await screen.rerender(show(140, false));
    await rest();
    expect(lastSeen()).toBe(139);
  });

  test('waits while a person selects text in it, and then the next item brings it to its end', async () => {
    const atEnd = vi.fn();
    const make = (end: number): ReactElement => <List items={list(0, end)} follow onAtEndChange={atEnd} />;
    const screen = await render(make(50));
    await rest();
    const id = firstSeen() + 1;
    const top = topOf(id);
    const stays = async (): Promise<void> => {
      await rest();
      expect(topOf(id)).toBeCloseTo(top, 0);
    };
    // The mouse is down, and nothing is selected yet.
    const press = { bubbles: true, button: 0, pointerType: 'mouse' };
    view().focus();
    item(id)?.dispatchEvent(new PointerEvent('pointerdown', press));
    // The press takes the focus.
    view().blur();
    await screen.rerender(make(51));
    await stays();
    getSelection()?.setBaseAndExtent(item(id) ?? view(), 0, item(id) ?? view(), 1);
    window.dispatchEvent(new PointerEvent('pointerup', press));
    await screen.rerender(make(55));
    await screen.rerender(make(70));
    await stays();
    expect(getSelection()?.isCollapsed).toBe(false);
    expect(atEnd.mock.calls).toEqual([[false]]);
    // Its end brings the list to its end, and it follows again.
    getSelection()?.removeAllRanges();
    await expect.poll(lastSeen).toBe(69);
    expect(atEnd).toHaveBeenLastCalledWith(true);
    await screen.rerender(make(71));
    await picture();
    expect(lastSeen()).toBe(70);
  });

  test('a button that a person presses with a selection does not move before its click', async () => {
    const screen = await render(<List items={list(0, 50)} follow />);
    await rest();
    const [, one, two] = seen();
    if (!one || !two) throw new Error('No items');
    getSelection()?.setBaseAndExtent(one, 0, one, 1);
    await screen.rerender(<List items={list(0, 70)} follow />);
    await rest();
    const id = Number(two.dataset['id']);
    await page.getByRole('button', { name: `Item ${String(id)}`, exact: true }).click();
    await expect.poll(() => two.offsetHeight).toBe(real(id) + 260);
    getSelection()?.removeAllRanges();
  });

  test('follows an item that grows just after a press on its text', async () => {
    const others = list(0, 50);
    const last = { id: 50, height: 60 };
    const screen = await render(<List items={[...others, last]} follow />);
    await rest();
    const element = item(50);
    if (!element) throw new Error('No item');
    // Beside its button
    await userEvent.click(element, { position: { x: 150, y: 40 } });
    await screen.rerender(<List items={[...others, { ...last, height: 160 }]} follow />);
    element.style.setProperty('height', '160px');
    await rest();
    expect(element.offsetHeight).toBe(160);
    expect(view().scrollHeight - view().scrollTop - view().clientHeight).toBeLessThan(2);
  });

  test('stays where the reader scrolls with a selection, and a way to the end is open', async () => {
    const screen = await render(<List items={list(0, 50)} follow />);
    await rest();
    const chosen = seen()[1] ?? view();
    getSelection()?.setBaseAndExtent(chosen, 0, chosen, 1);
    await screen.rerender(<List items={list(0, 90)} follow />);
    await rest();
    await turn(150);
    await rest();
    const id = firstSeen();
    const top = topOf(id);
    getSelection()?.removeAllRanges();
    await screen.rerender(<List items={list(0, 95)} follow />);
    await rest();
    expect(topOf(id)).toBeCloseTo(top, 0);
    // `toEnd` counts more than a selection.
    getSelection()?.setBaseAndExtent(item(id) ?? view(), 0, item(id) ?? view(), 1);
    control.toEnd();
    await rest();
    expect(lastSeen()).toBe(94);
    await screen.rerender(<List items={list(0, 99)} follow />);
    await rest();
    expect(lastSeen()).toBe(98);
    getSelection()?.removeAllRanges();
  });

  test('follows again at its end, also with an old selection far away', async () => {
    const screen = await render(<List items={list(0, 600)} follow guess={guess} />);
    await rest();
    view().focus();
    await userEvent.keyboard('{Home}');
    await rest();
    const chosen = item(1) ?? view();
    getSelection()?.setBaseAndExtent(chosen, 0, chosen, 1);
    // The end moves away while the last items come, so the first press can stop a little before it.
    await userEvent.keyboard('{End}');
    await rest();
    await userEvent.keyboard('{End}');
    await rest();
    expect(view().scrollHeight - view().scrollTop - view().clientHeight).toBeLessThan(2);
    await screen.rerender(<List items={list(0, 603)} follow guess={guess} />);
    await rest();
    expect(lastSeen()).toBe(602);
    getSelection()?.removeAllRanges();
  });

  test('what a person opens stays below the pointer', async () => {
    await render(<List items={list(0, 80)} follow />);
    await rest();
    const id = firstSeen() + 1;
    const top = topOf(id);
    await page.getByRole('button', { name: `Item ${String(id)}`, exact: true }).click();
    await rest();
    expect(topOf(id)).toBeCloseTo(top, 0);
    expect(item(id)?.offsetHeight).toBe(real(id) + 260);
  });
});

test('the item of a jump stays in its place when an item above it gets its real height', async () => {
  await render(<List items={list(0, 400)} />);
  await rest();
  control.goTo('200', { to: 20 });
  await picture();
  await picture();
  expect(topOf(200)).toBeCloseTo(20, 0);
  // Only its last pixels are in view, so it is the first item there.
  expect(firstSeen()).toBe(199);
  const above = item(199);
  above?.style.setProperty('height', `${String((above.offsetHeight ?? 0) + 130)}px`);
  await rest();
  expect(topOf(200)).toBeCloseTo(20, 0);
  // At rest, the first item in view holds the place again.
  above?.style.setProperty('height', `${String((above.offsetHeight ?? 0) - 130)}px`);
  await rest();
  expectFull();
});

test.each([20, -400])(
  'a list that starts at a place stays there when an item gets its real height: %i px',
  async (top) => {
    // It starts two times.
    await render(<List items={list(0, 400)} start={{ key: '200', above: -top }} />, {
      wrapper: React.StrictMode,
    });
    await picture();
    expect(topOf(200)).toBeCloseTo(top, 0);
    // It is between the item and what is in view, or above both.
    const above = item(top > 0 ? 199 : 201);
    above?.style.setProperty('height', `${String((above.offsetHeight ?? 0) + 130)}px`);
    await rest();
    expect(topOf(200)).toBeCloseTo(top, 0);
  },
);

test('a list that gets shorter by itself keeps the place of the reader, and does not go to its end', async () => {
  const some = list(0, 8);
  const screen = await render(<List items={some} follow />);
  await rest();
  control.goTo('0', { to: 0 });
  await rest();
  const toGo = view().scrollHeight - view().scrollTop - view().clientHeight;
  expect(toGo).toBeGreaterThan(50);
  // An older page comes in above, and one of its items is too high until the next picture.
  const older = list(-6, 0);
  await screen.rerender(<List items={[...older, ...some]} follow />);
  const high = item(-3);
  const height = high?.offsetHeight ?? 0;
  high?.style.setProperty('height', `${String(height + toGo + 200)}px`);
  await rest();
  expect(topOf(0)).toBeCloseTo(0, 0);
  await wait(0);
  high?.style.setProperty('height', `${String(height)}px`);
  // The layout is before the next frame, so the browser moves the box before the observer knows it.
  expect(view().scrollHeight).toBeGreaterThan(0);
  await rest();
  expect(topOf(0)).toBeCloseTo(0, 0);
  await screen.rerender(<List items={[...older, ...some, ...list(8, 20)]} follow />);
  await rest();
  expect(topOf(0)).toBeCloseTo(0, 0);
});

describe('the reader keeps', () => {
  test('the focus and the selected text', async () => {
    await render(<List items={list(0, 500)} />);
    await rest();
    item(1)?.querySelector('button')?.focus();
    view().scrollTop = 2500;
    await rest();
    expect(document.activeElement).toBe(item(1)?.querySelector('button'));
    // Far away, the list has the focus, and not the page.
    view().scrollTop = 30_000;
    await rest();
    expect(document.activeElement).toBe(view());
    const [from] = seen();
    if (!from) throw new Error('No item');
    getSelection()?.setBaseAndExtent(from, 0, from, 1);
    const id = Number(from.dataset['id']);
    view().scrollTop += 2500;
    await rest();
    expect(item(id)).toBe(from);
    expect(getSelection()?.isCollapsed).toBe(false);
  });

  test('nothing far away if the caller does that itself', async () => {
    await render(<List items={list(0, 500)} keepsUsed />);
    await rest();
    const button = item(1)?.querySelector('button');
    // WebKit scrolls to the focus some moments later.
    button?.focus({ preventScroll: true });
    view().scrollTop = 30_000;
    await expect.poll(() => item(1)).toBeNull();
    await rest();
    // The engine gives the focus to nobody.
    expect(document.activeElement).not.toBe(view());
  });

  test('the place for the next visit, also if the list goes away in the middle of a scroll', async () => {
    const all = list(0, 900);
    let last: NearPlace | undefined;
    const screen = await render(<List items={all} follow onStop={(place) => (last = place)} />);
    await rest();
    control.goTo('333', { to: 'start' });
    await rest();
    // No event came for this step yet. The items for it are in the page already.
    view().scrollTop += 200;
    const [first, top] = [firstSeen(), topOf(firstSeen())];
    await screen.unmount();
    expect(last).toEqual({ key: String(first), above: expect.closeTo(-top, 0) });
    await render(<List items={all} follow start={last} />);
    await rest();
    expect(topOf(first)).toBeCloseTo(top, 0);
  });

  test('the place for the next visit', async () => {
    const screen = await render(<List items={list(0, 900)} follow />);
    await rest();
    expect(control.place()).toEqual({ end: true });
    control.goTo('333', { to: 'start' });
    await rest();
    const place: NearPlace = control.place();
    const [first, top] = [firstSeen(), topOf(firstSeen())];
    await screen.unmount();
    await render(<List items={list(0, 900)} follow start={place} />);
    expect(topOf(first)).toBeCloseTo(top, 0);
    expectFull();
    await rest();
    expect(topOf(first)).toBeCloseTo(top, 0);
  });
});
