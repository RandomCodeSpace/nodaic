// The rail of a conversation with a long history, where only some messages are in the page.
import { useRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, Message, MessageRail, type ConversationControl } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import './story.css';

function frame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });
}
async function frames(count = 4): Promise<void> {
  for (let step = 0; step < count; step += 1) await frame();
}
function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
const slider = (): HTMLElement => find('[role="slider"]');
const value = (): string | null => slider().getAttribute('aria-valuetext');
const now = (): number => Number(slider().getAttribute('aria-valuenow')) - 1;
const isShown = (): boolean => (document.querySelector('[role="slider"]')?.getClientRects().length ?? 0) > 0;
const card = (): string | undefined => document.querySelector('.nd-message-rail-card')?.textContent;

const size = 2000;
const own = Array.from({ length: size }, (_, index) => ({
  id: `own${String(index)}`,
  text: `Question ${String(index)}`,
  time: `day ${String(index)}`,
}));
/** 60 questions and their answers are in the page. */
const part = 60;
function messages(from: number): ReactElement[] {
  return own.slice(from, from + part).flatMap(({ id, text }, at) => [
    <Message key={id} id={id} from="user">
      {text}
    </Message>,
    <Message key={`a${id}`} from="assistant">
      {Array.from({ length: 1 + ((from + at) % 4) * 6 }, (_, line) => (
        <p key={line}>Line {line} of the answer.</p>
      ))}
    </Message>,
  ]);
}

type Load = (id: string, signal: AbortSignal) => Promise<boolean>;
interface AppProps {
  load: Load;
  present?: string;
}
const numberOf = (id: string): number => own.findIndex((each) => each.id === id);

/** The application moves its window of messages, and then it scrolls. */
function useWindow(load: Load, scroll: (id: string) => void) {
  const [from, setFrom] = useState(size - part);
  const go = async (id: string, { signal }: { signal: AbortSignal }): Promise<boolean> => {
    if (!(await load(id, signal))) return false;
    if (signal.aborted) return false;
    setFrom(Math.max(0, Math.min(numberOf(id) - 20, size - part)));
    await frames(2);
    scroll(id);
    return true;
  };
  return { from, go };
}

function InConversation({ load, present }: AppProps): ReactElement {
  const control = useRef<ConversationControl>(null);
  const { from, go } = useWindow(load, (id) => control.current?.goTo(document.querySelector(`#${id}`)));
  return (
    <div className="box">
      <Conversation control={control} rail={<MessageRail messages={own} onGo={go} present={present} />}>
        {messages(from)}
      </Conversation>
    </div>
  );
}

/** A box of the application. The rail is before it in the page, so its refs come later. */
function Alone({ load, present }: AppProps): ReactElement {
  const view = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const [atEnd, setAtEnd] = useState(false);
  const { from, go } = useWindow(load, (id) => document.querySelector(`#${id}`)?.scrollIntoView());
  return (
    <div className="box own-box">
      <MessageRail messages={own} view={view} list={list} atEnd={atEnd} onGo={go} present={present} />
      <div
        ref={view}
        className="nd-conversation-view own-view"
        onScroll={({ currentTarget: box }) =>
          setAtEnd(from === size - part && box.scrollHeight - box.scrollTop - box.clientHeight < 32)
        }
      >
        <div ref={list} className="own-list">
          {messages(from)}
        </div>
      </div>
    </div>
  );
}

const view = (): HTMLElement => find('.nd-conversation-view');
const topOf = (selector: string): number =>
  find(selector).getBoundingClientRect().top - view().getBoundingClientRect().top;
/** Goes with the keys. Each step of Page Up is 10 messages. */
async function choose(index: number): Promise<void> {
  slider().focus();
  const steps = index / 10;
  await userEvent.keyboard(`{Home}${'{PageDown}'.repeat(steps)}`);
  await expect.poll(now).toBe(index);
}
const answer = (id: string): ReactElement => (
  <Message key={id} id={id} from="assistant">
    {Array.from({ length: 60 }, (_, line) => (
      <p key={line}>Line {line} of a long answer.</p>
    ))}
  </Message>
);
const wait = (time: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, time));
const Answers = ({ next, present }: { next?: boolean; present?: string }): ReactElement => (
  <div className="box">
    <Conversation rail={<MessageRail messages={own} onGo={() => undefined} present={present} />}>
      {answer('answer')}
      {next ? messages(700) : null}
    </Conversation>
  </div>
);

interface Call {
  id: string;
  signal: AbortSignal;
  /** The server answers. */
  end: (found: boolean) => void;
}
/** A server that answers when the test wants it. */
function server(): { load: Load; calls: Call[] } {
  const calls: Call[] = [];
  return {
    calls,
    load: (id, signal) =>
      new Promise((resolve) => {
        calls.push({ id, signal, end: resolve });
      }),
  };
}

beforeEach(async () => {
  await page.viewport(1000, 600);
});
afterEach(async () => {
  // The pointer must not rest on the rail of the next test.
  await userEvent.unhover(document.body);
});

describe.each([
  ['in a conversation', InConversation],
  ['in a box of the application', Alone],
])('%s', (_, App) => {
  test('a slow page: the mark waits, and then the message is there', async () => {
    const { load, calls } = server();
    await render(<App load={load} />);
    await expect.poll(isShown).toBe(true);
    await choose(100);
    expect(calls).toHaveLength(0);
    await userEvent.keyboard('{Enter}');
    expect(calls).toHaveLength(1);
    await expect.poll(value).toBe('101 of 2000, day 100, Loading: Question 100');
    expect(card()).toBe('101 of 2000LoadingQuestion 100');
    expect(slider().dataset['waiting']).toBe('');
    // The place of the reader is not lost, and a move does not stop the wait.
    await userEvent.keyboard('{Escape}');
    await userEvent.wheel(view(), { delta: { y: 60 } });
    await frames();
    expect(now()).toBe(100);
    calls[0]?.end(true);
    await expect.poll(() => slider().dataset['waiting']).toBe(undefined);
    expect(value()).toBe('101 of 2000, day 100: Question 100');
    // The messages around it get their real heights in the next pictures.
    await expect.poll(() => Math.abs(topOf('#own100'))).toBeLessThanOrEqual(13);
    // From here, the scroll moves the mark again, and all of it is in the page.
    for (let step = 0; step < 5; step += 1) {
      await userEvent.wheel(view(), { delta: { y: 300 } });
      await frames();
    }
    await expect.poll(now).toBeGreaterThan(101);
    expect(calls).toHaveLength(1);
    // This message is in the page, so the rail goes to it alone.
    slider().focus();
    await userEvent.keyboard('{Home}{PageDown}'.concat('{PageDown}'.repeat(9), '{ArrowDown}{Enter}'));
    await expect.poll(() => Math.abs(topOf('#own101') - 12)).toBeLessThanOrEqual(1);
    expect(calls).toHaveLength(1);
  }, 20_000);

  test.each([
    ['says that it is not there', async () => await Promise.resolve(false)],
    [
      'fails',
      async () => {
        await wait(60);
        throw new Error('No connection');
      },
    ],
  ] as [string, Load][])('the application %s: the old mark comes back', async (_name, load) => {
    await render(<App load={load} />);
    await expect.poll(isShown).toBe(true);
    // It is steady when the messages have their real heights.
    await wait(300);
    const before = now();
    await choose(50);
    await userEvent.keyboard('{Enter}{Escape}');
    await expect.poll(now).toBe(before);
    await expect.poll(() => slider().dataset['waiting']).toBe(undefined);
  });

  test('of two quick presses, the last one wins', async () => {
    const { load, calls } = server();
    await render(<App load={load} />);
    await expect.poll(isShown).toBe(true);
    const { height, width } = slider().getBoundingClientRect();
    for (const index of [100, 1500]) {
      const position = { x: width / 2, y: ((index + 0.5) * height) / size };
      // Firefox needs a picture of the rail before the pointer finds it.
      await expect
        .poll(async () => {
          await userEvent.hover(view(), { position: { x: 20, y: 20 } });
          await userEvent.hover(slider(), { position });
          return card();
        })
        .toBeTruthy();
      await userEvent.click(slider(), { position });
    }
    expect(calls.map(({ signal }) => signal.aborted)).toEqual([true, false]);
    await userEvent.hover(view(), { position: { x: 20, y: 20 } });
    const chosen = now();
    expect(Math.abs(chosen - 1500)).toBeLessThan(10);
    const [first, second] = calls;
    // The slow answer to the first press comes last, and it changes nothing.
    second?.end(true);
    await expect.poll(() => slider().dataset['waiting']).toBe(undefined);
    first?.end(true);
    await frames(8);
    expect(now()).toBe(chosen);
    expect(document.querySelector(`#${first?.id ?? ''}`)).toBeNull();
    await expect.poll(() => Math.abs(topOf(`#own${String(chosen)}`))).toBeLessThanOrEqual(13);
  });

  test('after a failure of the second press, the mark goes back to the place before the first one', async () => {
    const { load, calls } = server();
    await render(<App load={load} />);
    await expect.poll(isShown).toBe(true);
    await frames(4);
    const before = now();
    await choose(100);
    await userEvent.keyboard('{Enter}{PageDown}{Enter}{Escape}');
    expect(now()).toBe(110);
    calls[1]?.end(false);
    await expect.poll(now).toBe(before);
  });
});

test('a pull along the marks loads only the message at its end', async () => {
  const load = vi.fn<Load>(async () => await Promise.resolve(false));
  await render(<InConversation load={load} />);
  await expect.poll(isShown).toBe(true);
  const box = slider().getBoundingClientRect();
  const event = (type: string, y: number): void => {
    slider().dispatchEvent(
      new PointerEvent(type, { bubbles: true, pointerId: 1, clientX: box.left + 10, clientY: box.top + y }),
    );
  };
  // A pointer from a script cannot be caught, so the test does it.
  slider().setPointerCapture = () => undefined;
  slider().hasPointerCapture = () => true;
  event('pointerdown', 5);
  for (const y of [20, 40, 60, 80]) event('pointermove', y);
  expect(load).not.toHaveBeenCalled();
  event('pointerup', 80);
  expect(load).toHaveBeenCalledTimes(1);
  await frames();
});

test('the present mark is the message above, also if it is not in the page', async () => {
  const screen = await render(<Answers present="own333" />);
  await expect.poll(isShown).toBe(true);
  expect(now()).toBe(333);
  await screen.rerender(<Answers present="own334" />);
  expect(now()).toBe(334);
  // The next question is in the page. So the one before it is the present one, and nobody must say it.
  await screen.rerender(<Answers next />);
  view().scrollTop = 100;
  await expect.poll(now).toBe(699);
});

test('a rail without a box says what to do', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  await expect(render(<MessageRail messages={own} />)).rejects.toThrow(/Set it as `rail` of a Conversation/);
  error.mockRestore();
});

test('has no accessibility fault while it waits', async () => {
  setLook('paper', 'light');
  await render(<InConversation load={() => new Promise(() => undefined)} />);
  await expect.poll(isShown).toBe(true);
  await choose(100);
  await userEvent.keyboard('{Enter}');
  await expectNoFaults();
  if (import.meta.env['VITE_SHOTS']) await page.screenshot({ path: '__screenshots__/rail-waits.png' });
});
