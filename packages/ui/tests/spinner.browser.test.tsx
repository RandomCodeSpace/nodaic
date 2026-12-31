import './setup.ts';
import type { ReactElement } from 'react';
import { afterEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clockState } from '../src/components/clock.ts';
import { spinnerState } from '../src/components/spinner-steps.ts';
import {
  Button,
  Duration,
  Progress,
  ProgressCircle,
  Row,
  RowList,
  Skeleton,
  Spinner,
  Theme,
  Tile,
} from '../src/index.ts';

afterEach(() => {
  delete document.documentElement.dataset['ndMotion'];
  vi.useRealTimers();
});

const all = (): Element[] => [...document.querySelectorAll('.nd-spinner')];
const steps = (): boolean[] => all().map((spinner) => spinner.hasAttribute('data-dim'));
const wait = (time: number): Promise<void> => new Promise((resolve) => void setTimeout(resolve, time));

const running = (
  <>
    <Spinner label="Loads" />
    <Button busy>Save</Button>
    <Progress label="Copy" />
    <ProgressCircle label="Build" />
    <Skeleton lines={2} />
  </>
);

describe('the one mark for work that runs', () => {
  test('is the same in each component, and all of them change together', async () => {
    await render(running);
    expect(all()).toHaveLength(4);
    const seen = new Set<boolean | undefined>();
    const watch = new MutationObserver(() => {
      expect(new Set(steps()).size).toBe(1);
      seen.add(steps()[0]);
    });
    for (const spinner of all()) watch.observe(spinner, { attributeFilter: ['data-dim'] });
    await expect.poll(() => seen.size, { timeout: 4000 }).toBe(2);
    watch.disconnect();
    // A CSS animation would make the browser draw 60 pictures a second.
    expect(document.getAnimations()).toEqual([]);
  });

  test('changes its light and not its place or its size', async () => {
    await render(<Spinner label="Loads" size="large" />);
    const spinner = page.getByRole('img', { name: 'Loads' }).element();
    const looks = new Set<string>();
    const box = JSON.stringify(spinner.getBoundingClientRect());
    for (const dim of [true, false]) {
      spinner.toggleAttribute('data-dim', dim);
      looks.add(getComputedStyle(spinner).backgroundColor);
      expect(JSON.stringify(spinner.getBoundingClientRect())).toBe(box);
      // A layer of its own would cost more than the point.
      expect(getComputedStyle(spinner).opacity).toBe('1');
    }
    expect(looks.size).toBe(2);
  });

  test('has one timer for the page, and the seconds change with its step', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'], now: 5000 });
    const setTimer = vi.spyOn(globalThis, 'setTimeout');
    await render(
      <>
        {Array.from({ length: 40 }, (_, at) => (
          <span key={at}>
            <Spinner /> <Duration since={5000} />
          </span>
        ))}
      </>,
    );
    await vi.waitFor(() => expect(spinnerState()).toEqual({ inView: 40, running: true }));
    // 40 times and one for all spinners
    expect(clockState().waiting).toBe(41);
    setTimer.mockClear();
    const before = steps()[0];
    await vi.advanceTimersByTimeAsync(2000);
    expect(setTimer.mock.calls.filter(([, time]) => (time ?? 0) > 100)).toHaveLength(4);
    expect(steps()[0]).toBe(before);
    expect(document.querySelector('time')?.textContent).toBe('2s');
    setTimer.mockRestore();
  });
});

const Long = ({ above }: { above: number }): ReactElement => (
  <div ref={(element) => element?.style.setProperty('padding-top', `${String(above)}px`)}>
    <Spinner label="Loads" />
  </div>
);

describe('a spinner that nobody sees stands still', () => {
  test('outside of the view, and after it is gone', async () => {
    const screen = await render(<Long above={0} />);
    await expect.poll(spinnerState).toEqual({ inView: 1, running: true });
    await screen.rerender(<Long above={5000} />);
    await expect.poll(spinnerState).toEqual({ inView: 0, running: false });
    await screen.rerender(<Long above={0} />);
    await expect.poll(spinnerState).toEqual({ inView: 1, running: true });
    await screen.unmount();
    expect(spinnerState()).toEqual({ inView: 0, running: false });
    expect(clockState()).toEqual({ waiting: 0, running: false });
  });

  test('after a spinner that went away before the browser saw it', async () => {
    const screen = await render(<Spinner label="Loads" />);
    await screen.unmount();
    await wait(100);
    expect(spinnerState()).toEqual({ inView: 0, running: false });
  });

  test('in a part that nobody can use', async () => {
    const screen = await render(<div>{running}</div>);
    screen.container.firstElementChild?.setAttribute('inert', '');
    await wait(100);
    const before = steps();
    await wait(900);
    expect(steps()).toEqual(before);
  });

  test('with the motion "none" on the page or on a theme, and it moves again after that', async () => {
    document.documentElement.dataset['ndMotion'] = 'none';
    const screen = await render(<Spinner label="Loads" />);
    await wait(900);
    expect(steps()).toEqual([false]);
    expect(spinnerState().running).toBe(false);
    document.documentElement.dataset['ndMotion'] = 'full';
    await expect.poll(steps, { timeout: 2000 }).toEqual([true]);
    // It must not stop while it is quiet.
    document.documentElement.dataset['ndMotion'] = 'none';
    await expect.poll(steps).toEqual([false]);
    document.documentElement.dataset['ndMotion'] = 'full';
    await screen.rerender(
      <Theme look="paper" motion="none">
        <Spinner key="other" label="Loads" />
      </Theme>,
    );
    await wait(900);
    expect(steps()).toEqual([false]);
  });
});

test('a late mark shows after a short time', async () => {
  await render(<Spinner late label="Loads the list" />);
  // A screen reader has the words from the start.
  const mark = page.getByRole('img', { name: 'Loads the list' }).element();
  const late = mark
    .getAnimations()
    .find((one) => one instanceof CSSAnimation && one.animationName === 'nd-spinner-late');
  if (!late) throw new Error('It shows immediately');
  late.pause();
  const at = (time: number): string => {
    late.currentTime = time;
    return getComputedStyle(mark).opacity;
  };
  expect([at(0), at(299), at(301)]).toEqual(['0', '0', '1']);
});

test('a late mark needs no animation in a page where nothing moves', async () => {
  document.documentElement.dataset['ndMotion'] = 'none';
  await render(<Spinner late label="Loads the list" />);
  const mark = page.getByRole('img', { name: 'Loads the list' }).element();
  expect(getComputedStyle(mark).opacity).toBe('0');
  expect(document.getAnimations()).toEqual([]);
  await expect.poll(() => getComputedStyle(mark).opacity).toBe('1');
  expect(clockState()).toEqual({ waiting: 0, running: false });
});

test('a skeleton with a tile keeps the place of rows with a tile and two lines', async () => {
  await render(
    <>
      <RowList label="Files">
        {['a', 'b', 'c'].map((name) => (
          <Row key={name} mark={<Tile text={name} />} detail="Two lines" onClick={() => undefined}>
            {name}
          </Row>
        ))}
      </RowList>
      <Skeleton size="row" tile lines={3} />
    </>,
  );
  const [row, tile, waits, mark] = ['.nd-rows', '.nd-tile', '.nd-skeleton', '.nd-skeleton-line'].map((name) =>
    document.querySelector(name)?.getBoundingClientRect(),
  );
  expect(waits?.height).toBe(row?.height);
  expect([mark?.width, mark?.height, mark?.left]).toEqual([tile?.width, tile?.height, tile?.left]);
  const beside = [...document.querySelectorAll('.nd-skeleton-row:first-child > .nd-skeleton-line')].map(
    (part) => part.getBoundingClientRect(),
  );
  const title = document.querySelector('.nd-row-title')?.getBoundingClientRect();
  expect(beside.slice(1).map(({ left }) => left)).toEqual([title?.left, title?.left]);
});
