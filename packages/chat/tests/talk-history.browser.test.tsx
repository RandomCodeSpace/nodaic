import { createRef, StrictMode, useState, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, type ConversationControl } from '../src/components/talk.tsx';
import type { Entry } from '../src/components/talk-entries.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

const words = 'The first worker claims all messages before the second one gets a turn. ';
const turns = (from: number, to: number): Entry[] =>
  Array.from({ length: to - from }, (_, at): Entry[] => [
    { kind: 'user', id: `u${String(from + at)}`, text: `Question ${String(from + at)}` },
    { kind: 'answer', id: `a${String(from + at)}`, text: words.repeat(6) },
  ]).flat();
/** Closed turns take almost no room. */
const lines = (from: number, to: number): Entry[] =>
  Array.from({ length: to - from }, (_, at) => ({
    kind: 'line',
    id: `l${String(from + at)}`,
    text: `Line ${String(from + at)}`,
  }));

const view = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-conversation-view');
  if (!found) throw new Error('No view');
  return found;
};
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-id="${id}"]`);
const topOf = (id: string): number =>
  (byId(id)?.getBoundingClientRect().top ?? Number.NaN) - view().getBoundingClientRect().top;
const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
const rest = (): Promise<void> => wait(300);
const turnWheel = (y: number): Promise<void> => userEvent.wheel(view(), { delta: { y } });
const latest = (): ReturnType<typeof page.getByRole> =>
  page.getByRole('button', { name: 'Go to the newest message' });

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

/** An application that keeps only some pages, and answers after a moment. */
function Pages({
  make,
  count,
  size,
  kept,
  start,
  onAsk,
}: {
  make: (from: number, to: number) => Entry[];
  count: number;
  size: number;
  kept: number;
  start: number;
  onAsk: (side: string) => void;
}): ReactElement {
  const [[from, to], setPages] = useState([start, start + 1]);
  const [loads, setLoads] = useState<string>();
  const load = (side: 'older' | 'newer') => (): void => {
    onAsk(side);
    setLoads(side);
    setTimeout(() => {
      setLoads(undefined);
      setPages(([first, end]) =>
        side === 'older'
          ? [first - 1, Math.min(end, first - 1 + kept)]
          : [Math.max(first, end + 1 - kept), end + 1],
      );
    }, 20);
  };
  const [first, end] = [from, to];
  return (
    <Conversation
      entries={make(first * size, end * size)}
      older={first > 0 ? { state: loads === 'older' ? 'loading' : 'more', onLoad: load('older') } : undefined}
      newer={
        end < count ? { state: loads === 'newer' ? 'loading' : 'more', onLoad: load('newer') } : undefined
      }
    />
  );
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('a history in pages', () => {
  test('a list that does not fill its place gets the pages that it needs', async () => {
    const onAsk = vi.fn();
    await render(<Pages make={lines} count={20} size={8} kept={20} start={19} onAsk={onAsk} />, {
      wrapper: Box,
    });
    await expect.poll(() => view().scrollHeight > view().clientHeight).toBe(true);
    const count = onAsk.mock.calls.length;
    expect((count + 1) * 8 * 32).toBeLessThan(600 + 8 * 32 + 100);
    await wait(500);
    expect(onAsk).toHaveBeenCalledTimes(count);
    // The reader goes up, and gets one page for it.
    await turnWheel(-40);
    await expect.poll(() => onAsk.mock.calls.length).toBeGreaterThan(count);
    await wait(1200);
    // A second page can come while the wheel still moves the list, but no more.
    expect(onAsk.mock.calls.length).toBeLessThanOrEqual(count + 2);
  });

  test('two ends near the view do not push each other out', async () => {
    const onAsk = vi.fn();
    // Two pages never fill the place.
    await render(<Pages make={lines} count={40} size={4} kept={2} start={6} onAsk={onAsk} />, {
      wrapper: Box,
    });
    await wait(1500);
    const sides = new Set(onAsk.mock.calls.map(([side]) => String(side)));
    expect([...sides]).toEqual(['older']);
    const count = onAsk.mock.calls.length;
    expect(count).toBeLessThanOrEqual(6);
    await wait(500);
    expect(onAsk).toHaveBeenCalledTimes(count);
    // The reader goes down, and the pages that they left do not come back by themselves.
    onAsk.mockClear();
    await turnWheel(100);
    await expect.poll(() => onAsk.mock.calls.length).toBeGreaterThan(0);
    await wait(500);
    expect(new Set(onAsk.mock.calls.map(([side]) => String(side)))).toEqual(new Set(['newer']));
  });

  test('a page that the application did not load comes again only when the reader goes on', async () => {
    const onLoad = vi.fn();
    const older = { state: 'more', onLoad } as const;
    const screen = await render(<Conversation entries={turns(10, 30)} older={older} />, { wrapper: Box });
    await rest();
    // Near the start first: a slow browser needs more than a second for all the way, and then it asks again.
    view().scrollTop = 200;
    await rest();
    expect(onLoad).not.toHaveBeenCalled();
    // One turn only: a second one, more than a second later, would be a new move.
    await turnWheel(-3000);
    await expect.poll(() => view().scrollTop).toBe(0);
    expect(onLoad).toHaveBeenCalledTimes(1);
    await wait(1100);
    await screen.rerender(<Conversation entries={turns(10, 30)} older={{ ...older }} />);
    // The application gave the page up.
    await screen.rerender(<Conversation entries={turns(10, 30)} older={{ state: 'loading', onLoad }} />);
    await screen.rerender(<Conversation entries={turns(10, 30)} older={{ ...older }} />);
    await rest();
    expect(onLoad).toHaveBeenCalledTimes(1);
    await turnWheel(-100);
    await expect.poll(() => onLoad.mock.calls.length).toBe(2);
  });

  test.each(['the button', 'the End key'])(
    'a page that the application gives up at the return to the end with %s does not come again by itself',
    async (way) => {
      const onLoad = vi.fn();
      /** It gives up the page as soon as the reader is at the end. */
      const App = (): ReactElement => {
        const [loads, setLoads] = useState(false);
        return (
          <Conversation
            entries={turns(40, 52)}
            older={{
              state: loads ? 'loading' : 'more',
              onLoad: (reason) => {
                onLoad(reason);
                setLoads(true);
              },
            }}
            onAtEndChange={(atEnd) => {
              if (atEnd) setLoads(false);
            }}
          />
        );
      };
      await render(<App />, { wrapper: Box });
      await rest();
      expect(onLoad).not.toHaveBeenCalled();
      await turnWheel(-20_000);
      await expect.poll(() => onLoad.mock.calls).toEqual([['move']]);
      if (way === 'the button') await latest().click();
      else {
        view().focus();
        await userEvent.keyboard('{End}');
      }
      await expect.poll(toGo).toBeLessThan(2);
      await wait(1300);
      expect(onLoad).toHaveBeenCalledTimes(1);
      // The next real move gets it at once.
      await turnWheel(-20_000);
      await expect.poll(() => onLoad.mock.calls).toEqual([['move'], ['move']]);
    },
  );

  test('a short list fills its place, and not after a press to go to the end', async () => {
    const onLoad = vi.fn();
    const control = createRef<ConversationControl>();
    const list = (loads: boolean): ReactElement => (
      <Conversation
        control={control}
        entries={lines(0, 3)}
        older={{ state: loads ? 'loading' : 'more', onLoad }}
      />
    );
    const screen = await render(list(false), { wrapper: Box });
    await expect.poll(() => onLoad.mock.calls).toEqual([['fill']]);
    await screen.rerender(list(true));
    control.current?.toEnd();
    await screen.rerender(list(false));
    await wait(200);
    expect(onLoad).toHaveBeenCalledTimes(1);
    await turnWheel(-40);
    await expect.poll(() => onLoad.mock.calls).toEqual([['fill'], ['move']]);
  });

  test('the end of what is loaded is not the end, and new pages do not take the reader with them', async () => {
    const onAtEndChange = vi.fn();
    const onLoad = vi.fn();
    const talk = (to: number, more: boolean): ReactElement => (
      <Conversation
        entries={turns(0, to)}
        newer={more ? { state: 'more', onLoad } : undefined}
        onAtEndChange={onAtEndChange}
      />
    );
    const screen = await render(talk(20, true), { wrapper: Box });
    await rest();
    expect(toGo()).toBeLessThan(2);
    expect(onLoad).not.toHaveBeenCalled();
    expect(onAtEndChange).toHaveBeenLastCalledWith(false);
    await expect.element(latest()).toBeVisible();
    await turnWheel(50);
    // Firefox says it a moment after the wheel.
    await expect.poll(() => onLoad.mock.calls.length).toBe(1);
    const top = topOf('u19');
    await screen.rerender(talk(40, true));
    await rest();
    expect(Math.abs(topOf('u19') - top)).toBeLessThan(2);
    // The last page: this end is the newest one now, and the list follows it.
    onAtEndChange.mockClear();
    await screen.rerender(talk(40, false));
    await rest();
    expect(onAtEndChange).not.toHaveBeenCalled();
    await latest().click();
    await expect.poll(toGo).toBeLessThan(2);
    expect(onAtEndChange).toHaveBeenLastCalledWith(true);
    await screen.rerender(talk(45, false));
    await rest();
    expect(toGo()).toBeLessThan(2);
  });

  test('an end has the words of the application, and says why it did not load', async () => {
    const onLoad = vi.fn();
    const talk = (state: 'more' | 'failed'): ReactElement => (
      <Conversation
        entries={lines(0, 3)}
        newer={{ state, onLoad, words: 'Later messages', error: 'The server is not there.' }}
      />
    );
    const screen = await render(talk('failed'), { wrapper: Box });
    await expect.element(page.getByText(/^The server is not there\./)).toBeVisible();
    await expectNoFaults();
    await page.getByRole('button', { name: 'Try again' }).click();
    expect(onLoad).toHaveBeenCalledTimes(1);
    await screen.rerender(talk('more'));
    onLoad.mockClear();
    await page.getByRole('button', { name: 'Later messages' }).click();
    expect(onLoad).toHaveBeenCalled();
  });

  test('the button beside a long reason keeps its words in one line on a phone', async () => {
    await page.viewport(390, 700);
    const error =
      'The server did not answer in 30 seconds, and the page with the older messages is not there.';
    const older = { state: 'failed', onLoad: vi.fn(), error } as const;
    await render(<Conversation entries={lines(0, 3)} older={older} />, { wrapper: Box });
    const again = page.getByRole('button', { name: 'Try again' }).element();
    const range = document.createRange();
    range.selectNodeContents(again);
    expect(range.getClientRects()).toHaveLength(1);
  });

  test('the button to the newest message covers nothing of an end that failed', async () => {
    await page.viewport(390, 700);
    const error =
      'The server did not answer in 30 seconds, and the page with the newer messages is not there.';
    const newer = { state: 'failed', onLoad: vi.fn(), error } as const;
    onTestFinished(() => void document.documentElement.style.removeProperty('font-size'));
    for (const size of ['100%', '200%']) {
      document.documentElement.style.setProperty('font-size', size);
      const screen = await render(<Conversation entries={turns(0, 5)} newer={newer} />, { wrapper: Box });
      view().scrollTop = view().scrollHeight;
      await rest();
      const again = page.getByRole('button', { name: 'Try again' }).element().getBoundingClientRect();
      const range = document.createRange();
      range.selectNodeContents(document.querySelector('[data-side="newer"]') ?? document.body);
      const jump = latest().element().getBoundingClientRect();
      expect(again.right, size).toBeLessThanOrEqual(jump.left);
      expect(range.getBoundingClientRect().right, size).toBeLessThanOrEqual(jump.left);
      expect(again.left, size).toBeGreaterThan(0);
      await screen.unmount();
    }
  });

  test.each([10, 20, 60, 400])(
    'without onLatest, End stays at the end of what was loaded, and the next page comes below: %s ms',
    async (time) => {
      const onLoad = vi.fn();
      const talk = (to: number): ReactElement => (
        <Conversation entries={turns(0, to)} newer={to < 60 ? { state: 'more', onLoad } : undefined} />
      );
      const screen = await render(talk(20), { wrapper: Box });
      await rest();
      view().scrollTop = 600;
      await rest();
      view().focus();
      await userEvent.keyboard('{End}');
      await expect.poll(() => onLoad.mock.calls.length).toBeGreaterThan(0);
      await wait(time);
      await screen.rerender(talk(40));
      await wait(700);
      // The end of the last answer is in view, and near the end of the view.
      const place = topOf('u19');
      const end = topOf('u20');
      expect(end).toBeLessThan(view().clientHeight + 40);
      expect(end).toBeGreaterThan(view().clientHeight - 100);
      expect(toGo()).toBeGreaterThan(500);
      await screen.rerender(talk(60));
      await wait(300);
      expect(Math.abs(topOf('u19') - place)).toBeLessThan(2);
    },
  );

  test('Home, End and the button go to the true ends of the history', async () => {
    const onStart = vi.fn();
    const onLatest = vi.fn();
    const onLoad = vi.fn();
    const side = { state: 'more', onLoad } as const;
    const talk = (from: number, to: number): ReactElement => (
      <Conversation
        entries={turns(from, to)}
        older={from > 0 ? { ...side, onStart } : undefined}
        newer={to < 100 ? side : undefined}
        onLatest={onLatest}
      />
    );
    const screen = await render(talk(40, 60), { wrapper: Box });
    await rest();
    await latest().click();
    expect(onLatest).toHaveBeenCalledTimes(1);
    await screen.rerender(talk(80, 100));
    await expect.poll(() => byId('u99') !== null && toGo() < 2).toBe(true);
    await expect.element(latest()).not.toBeInTheDocument();
    view().focus();
    await userEvent.keyboard('{Home}');
    expect(onStart).toHaveBeenCalledTimes(1);
    await screen.rerender(talk(0, 20));
    await expect.poll(() => view().scrollTop).toBe(0);
    await expect.poll(() => topOf('u0')).toBeGreaterThan(0);
    await userEvent.keyboard('{End}');
    expect(onLatest).toHaveBeenCalledTimes(2);
    await screen.rerender(talk(80, 100));
    await expect.poll(() => byId('u99') !== null && toGo() < 2).toBe(true);
    expect(onLoad).not.toHaveBeenCalled();
  });
});
