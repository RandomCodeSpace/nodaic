import { type ReactElement } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { finger } from '../../ui/tests/finger.ts';
import {
  Composer,
  Conversation,
  Message,
  MessageRail,
  type ConversationProps,
  type MessageRailProps,
  type RailMessage,
} from '../src/index.ts';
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
const view = (): HTMLElement => find('.nd-conversation-view');
const slider = (): HTMLElement => find('[role="slider"]');
const value = (): string | null => slider().getAttribute('aria-valuetext');
const isShown = (): boolean => (document.querySelector('[role="slider"]')?.getClientRects().length ?? 0) > 0;
const card = (): string | undefined => document.querySelector('.nd-message-rail-card')?.textContent;

const textOf = (number: number): string => `Question ${String(number)} about the build`;

/** A question and its answer for each number. The answers have very different heights. */
function List({
  from = 0,
  to = 30,
  ...rest
}: { from?: number; to?: number } & ConversationProps): ReactElement {
  const numbers = Array.from({ length: to - from }, (_, index) => from + index);
  return (
    <div className="box">
      <Conversation
        rail={<MessageRail messages={numbers.map((n) => ({ id: `own${String(n)}`, text: textOf(n) }))} />}
        {...rest}
      >
        {numbers.flatMap((number) => [
          <Message key={`own${String(number)}`} id={`own${String(number)}`} from="user">
            {textOf(number)}
          </Message>,
          <Message key={`answer${String(number)}`} from="assistant">
            {Array.from({ length: 1 + (Math.abs(number) % 5) * 4 }, (_, line) => (
              <p key={line}>Line {line} of the answer.</p>
            ))}
          </Message>,
        ])}
      </Conversation>
    </div>
  );
}

/** The number of the last question that starts in the upper third or above it, from the real places. */
function presentPlace(): number {
  const edge = view().getBoundingClientRect().top + view().clientHeight * 0.34;
  const own = [...document.querySelectorAll('.nd-message[data-from="user"]')];
  return Math.max(own.filter((message) => message.getBoundingClientRect().top <= edge).length, 1);
}

test('a scroll moves the present mark, and React does nothing', async () => {
  await page.viewport(1000, 600);
  await render(<List />);
  await expect.poll(isShown).toBe(true);
  await expect.poll(value).toBe(`30 of 30: ${textOf(29)}`);
  let changes = 0;
  const observer = new MutationObserver((records) => (changes += records.length));
  observer.observe(find('.nd-conversation'), { childList: true, subtree: true });
  const places = new Set<string | null>();
  await userEvent.wheel(view(), { delta: { y: -300 } });
  await frames();
  changes = 0;
  for (let step = 0; step < 20; step += 1) {
    await userEvent.wheel(view(), { delta: { y: -250 } });
    await frames();
    await expect.poll(() => slider().getAttribute('aria-valuenow')).toBe(String(presentPlace()));
    places.add(value());
  }
  observer.disconnect();
  expect(places.size).toBeGreaterThan(5);
  expect(changes).toBe(0);
}, 20_000);

test('the pointer shows a card, and a press goes to the message', async () => {
  await page.viewport(1000, 600);
  await render(<List />);
  await expect.poll(isShown).toBe(true);
  const { height, width } = slider().getBoundingClientRect();
  const at = (index: number): { x: number; y: number } => ({
    x: width / 2,
    y: ((index + 0.5) * height) / 30,
  });
  await userEvent.hover(slider(), { position: at(4) });
  await expect.poll(card).toBe(`5 of 30${textOf(4)}`);
  const box = find('.nd-message-rail-card').getBoundingClientRect();
  expect(box.right).toBeLessThanOrEqual(slider().getBoundingClientRect().left);
  await userEvent.click(slider(), { position: at(12) });
  await expect.poll(() => find('#own12').hasAttribute('data-nd-flash')).toBe(true);
  const top = find('#own12').getBoundingClientRect().top - view().getBoundingClientRect().top;
  expect(Math.abs(top - 12)).toBeLessThanOrEqual(1);
  await userEvent.hover(view(), { position: { x: 20, y: 20 } });
  await expect.poll(card).toBe(undefined);
  expect(value()).toBe(`13 of 30: ${textOf(12)}`);
  // The rail is not in the box that scrolls, and the wheel moves the text also there.
  const before = view().scrollTop;
  await userEvent.wheel(slider(), { delta: { y: 200 } });
  await expect.poll(() => view().scrollTop).toBeGreaterThan(before + 150);
});

test('the keys choose a message, Enter goes to it, and Escape goes back', async () => {
  await page.viewport(1000, 600);
  await render(<List />);
  await expect.poll(isShown).toBe(true);
  // The pointer can still be on the rail from the test before.
  await userEvent.hover(view(), { position: { x: 20, y: 20 } });
  const top = view().scrollTop;
  view().focus();
  await userEvent.keyboard('{Tab}');
  await expect.poll(() => document.activeElement).toBe(slider());
  await expect.poll(card).toBe(`30 of 30${textOf(29)}`);
  await userEvent.keyboard('{ArrowUp}{ArrowUp}');
  await expect.poll(value).toBe(`28 of 30: ${textOf(27)}`);
  expect(view().scrollTop).toBe(top);
  await userEvent.keyboard('{Escape}');
  await expect.poll(card).toBe(undefined);
  expect(value()).toBe(`30 of 30: ${textOf(29)}`);
  await userEvent.keyboard('{Home}{PageDown}{ArrowDown}{Enter}');
  await expect.poll(() => find('#own11').hasAttribute('data-nd-flash')).toBe(true);
  expect(document.activeElement).toBe(slider());
  // The last message cannot stand at the top, and it is the present one.
  await userEvent.keyboard('{End}{ArrowUp}{Enter}{Escape}');
  await frames(8);
  expect(value()).toBe(`29 of 30: ${textOf(28)}`);
});

test('a mouse that rests on the marks does not take the choice of a key', async () => {
  await page.viewport(1000, 600);
  await render(<List />);
  await expect.poll(isShown).toBe(true);
  const { left, top, width, height } = slider().getBoundingClientRect();
  const move = (index: number): void => {
    const place = { clientX: left + width / 2, clientY: top + ((index + 0.5) * height) / 30 };
    slider().dispatchEvent(
      new PointerEvent('pointermove', { bubbles: true, pointerType: 'mouse', ...place }),
    );
  };
  move(4);
  await expect.poll(card).toBe(`5 of 30${textOf(4)}`);
  slider().focus();
  await userEvent.keyboard('{Home}{ArrowDown}');
  await expect.poll(card).toBe(`2 of 30${textOf(1)}`);
  // The browser sends this one when the page changes below the mouse.
  move(4);
  await frames();
  expect(card()).toBe(`2 of 30${textOf(1)}`);
  move(8);
  await expect.poll(card).toBe(`9 of 30${textOf(8)}`);
});

test('older and new messages keep the mark correct', async () => {
  await page.viewport(1000, 600);
  const screen = await render(<List />);
  await expect.poll(isShown).toBe(true);
  // At its first rest, the list draws the messages above. Before it, WebKit on Linux stops the wheel at their real heights.
  await new Promise((done) => setTimeout(done, 400));
  await userEvent.wheel(view(), { delta: { y: -2500 } });
  // Firefox can scroll later than some pictures after the wheel.
  await expect.poll(value).not.toContain(textOf(29));
  await expect.poll(() => slider().getAttribute('aria-valuenow')).toBe(String(presentPlace()));
  const text = value()?.split(': ')[1];
  await screen.rerender(<List from={-20} />);
  expect(value()?.split(': ')[1]).toBe(text);
  await frames(8);
  expect(value()?.split(': ')[1]).toBe(text);
  expect(slider().getAttribute('aria-valuemax')).toBe('50');
  view().scrollTop = view().scrollHeight;
  await frames();
  await screen.rerender(<List from={-20} to={31} />);
  await expect.poll(value).toBe(`51 of 51: ${textOf(30)}`);
});

test('a scroll over a long way finds the message, also if some messages are not in the page', async () => {
  await page.viewport(1000, 600);
  const own = Array.from({ length: 300 }, (_, index) => ({ id: `own${String(index)}`, text: textOf(index) }));
  const lost = own.slice(0, 40).map(({ id, text }) => ({ id: `lost-${id}`, text }));
  await render(<List to={300} rail={<MessageRail messages={[...lost, ...own]} />} />);
  await expect.poll(isShown).toBe(true);
  for (const part of [0.5, 0.05, 0.9, 0]) {
    view().scrollTop = view().scrollHeight * part;
    await frames(8);
    await expect.poll(() => slider().getAttribute('aria-valuenow')).toBe(String(presentPlace() + 40));
  }
}, 20_000);

test('there is no rail in a narrow place, a low place or a short conversation', async () => {
  await page.viewport(570, 600);
  const screen = await render(<List />);
  await frames();
  expect(isShown()).toBe(false);
  await page.viewport(1000, 600);
  await expect.poll(isShown).toBe(true);
  find('.box').style.blockSize = '18rem';
  await expect.poll(isShown).toBe(false);
  find('.box').style.blockSize = '';
  await expect.poll(isShown).toBe(true);
  await screen.rerender(<List to={3} />);
  await expect.poll(isShown).toBe(false);
  // Four questions with their answers do not fill two windows.
  await page.viewport(1000, 900);
  find('.box').style.blockSize = '890px';
  await screen.rerender(<List to={4} />);
  await frames();
  expect(isShown()).toBe(false);
});

const answer = '[data-from="assistant"] > .nd-message-body';
function edges(selector: string): number[] {
  const { left, right } = find(selector).getBoundingClientRect();
  return [left, right];
}

test.each([
  [390, 'ltr', 'full'],
  [600, 'ltr', 'medium'],
  [760, 'ltr', 'medium'],
  [800, 'rtl', 'full'],
  [840, 'ltr', 'full'],
  [1100, 'rtl', 'medium'],
  [1200, 'ltr', 'full'],
] as const)(
  'the marks stand in the side, and the text and the field end at one line: %i px, %s, %s',
  async (width, direction, wide) => {
    await page.viewport(width, 600);
    document.documentElement.dir = direction;
    const field = <Composer onSend={() => undefined} />;
    const size = wide === 'full' ? { width: wide } : {};
    const screen = await render(<List {...size} dock={field} rail={undefined} />);
    find('.box').style.blockSize = '560px';
    await frames();
    const text = edges(answer);
    expect(edges('.nd-composer')).toEqual(text);
    await screen.unmount();
    const other = await render(<List {...size} dock={field} />);
    find('.box').style.blockSize = '560px';
    await (width < 576 ? frames() : expect.poll(isShown).toBe(true));
    expect(edges(answer)).toEqual(text);
    expect(edges('.nd-composer')).toEqual(text);
    if (isShown()) {
      const [start = 0, end = 0] = text;
      const [first = 0, last = 0] = edges('.nd-conversation');
      const marks = edges('.nd-message-rail-marks');
      expect(direction === 'ltr' ? (marks[0] ?? 0) - end : start - (marks[1] ?? 0)).toBeGreaterThan(2);
      // The area of the press and the marks in it
      for (const [left = 0, right = 0] of [edges('[role="slider"]'), marks]) {
        if (direction === 'ltr') expect(left).toBeGreaterThanOrEqual(end);
        else expect(right).toBeLessThanOrEqual(start);
        expect(left).toBeGreaterThanOrEqual(first);
        expect(right).toBeLessThanOrEqual(last);
      }
    }
    await other.unmount();
    document.documentElement.dir = '';
  },
);

const draft = (lines: number): ReactElement => (
  <div>
    {Array.from({ length: lines }, (_, line) => (
      <p key={line}>Line {line} of the draft</p>
    ))}
  </div>
);
const ends = (): number[] => [
  slider().getBoundingClientRect().bottom,
  find('.nd-conversation-dock').getBoundingClientRect().top,
];

test('stands beside the messages and never over the field below them', async () => {
  await page.viewport(640, 900);
  const screen = await render(<List to={100} width="full" dock={draft(2)} />);
  find('.box').style.blockSize = '800px';
  await expect.poll(isShown).toBe(true);
  const [first = 0, top = 0] = ends();
  expect(first).toBeLessThanOrEqual(top);
  await screen.rerender(<List to={100} width="full" dock={draft(10)} />);
  await expect.poll(() => ends()[1]).toBeLessThan(top - 100);
  await expect
    .poll(() => {
      const [rail = 0, dock = 0] = ends();
      return rail <= dock;
    })
    .toBe(true);
  expect(isShown()).toBe(true);
});

test('is beside the text, also from right to left, and hundreds of marks are one element', async () => {
  await page.viewport(900, 600);
  for (const direction of ['ltr', 'rtl']) {
    document.documentElement.dir = direction;
    const screen = await render(<List to={400} />);
    await expect.poll(isShown).toBe(true);
    const rail = slider().getBoundingClientRect();
    const text = find('.nd-conversation-list').getBoundingClientRect();
    if (direction === 'ltr') expect(rail.left).toBeGreaterThanOrEqual(text.right);
    else expect(rail.right).toBeLessThanOrEqual(text.left);
    expect(rail.height).toBeLessThanOrEqual(find('.box').clientHeight);
    expect(document.querySelectorAll('.nd-message-rail-place *').length).toBeLessThan(5);
    await screen.unmount();
  }
  document.documentElement.dir = '';
}, 20_000);

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('%s %s has no accessibility fault', async (look, scheme) => {
  setLook(look, scheme);
  await page.viewport(1000, 600);
  await render(<List />);
  await expect.poll(isShown).toBe(true);
  view().focus();
  await userEvent.keyboard('{Tab}{ArrowUp}');
  await expect.poll(card).toBeTruthy();
  await expectNoFaults();
  if (import.meta.env['VITE_SHOTS'] && server.browser === 'chromium')
    await page.screenshot({ path: `__screenshots__/rail-${look}-${scheme}.png` });
});

test.runIf(server.browser === 'chromium')(
  'a finger has an area of 44 px, and moves along the marks',
  async () => {
    await finger(true);
    await page.viewport(1100, 700);
    try {
      await render(<List />);
      await expect.poll(isShown).toBe(true);
      const box = slider().getBoundingClientRect();
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.left).toBeGreaterThanOrEqual(find('.nd-conversation-list').getBoundingClientRect().right);
      const frameBox = window.frameElement?.getBoundingClientRect();
      const x = (frameBox?.left ?? 0) + box.left + 20;
      const y = (index: number): number => (frameBox?.top ?? 0) + box.top + ((index + 0.5) * box.height) / 30;
      await cdp().send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y: y(3) }] });
      await expect.poll(card).toBe(`4 of 30${textOf(3)}`);
      await cdp().send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x, y: y(9) }] });
      await expect.poll(card).toBe(`10 of 30${textOf(9)}`);
      await cdp().send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
      await expect.poll(card).toBe(undefined);
      expect(value()).toBe(`10 of 30: ${textOf(9)}`);
      await expect
        .poll(() =>
          Math.round(find('#own9').getBoundingClientRect().top - view().getBoundingClientRect().top),
        )
        .toBe(12);
    } finally {
      await finger(false);
    }
  },
);

const many = (count: number, wordsOf: (number: number) => string = textOf): RailMessage[] =>
  Array.from({ length: count }, (_, n) => ({
    id: `own${String(n)}`,
    text: wordsOf(n),
    ...(n % 2 === 0 && { time: '16:42' }),
  }));
const over = async (index: number, count = 30): Promise<void> => {
  const { height, width } = slider().getBoundingClientRect();
  await userEvent.hover(slider(), { position: { x: width / 2, y: ((index + 0.5) * height) / count } });
  await expect.poll(card).toContain(`${String(index + 1)} of ${String(count)}`);
};
const away = async (): Promise<void> => {
  await userEvent.hover(view(), { position: { x: 20, y: 20 } });
  await expect.poll(card).toBe(undefined);
};
const part = (name: string): HTMLElement | null => document.querySelector(`.nd-message-rail-${name}`);

const start = async (preview: MessageRailProps['preview'], messages = many(30)): Promise<void> => {
  await page.viewport(1000, 600);
  await render(<List rail={<MessageRail messages={messages} preview={preview} />} />);
  await expect.poll(isShown).toBe(true);
  await away();
};

const place = (index: number): { x: number; y: number } => {
  const { height, width } = slider().getBoundingClientRect();
  return { x: width / 2, y: ((index + 0.5) * height) / 30 };
};

describe('the card after a press', () => {
  test('closes until the pointer leaves the marks, because it would cover the message', async () => {
    await start(undefined);
    await over(4);
    await userEvent.click(slider(), { position: place(12) });
    await expect.poll(card).toBe(undefined);
    await expect.poll(() => find('#own12').hasAttribute('data-nd-flash')).toBe(true);
    for (const index of [12, 13, 20]) {
      await userEvent.hover(slider(), { position: place(index) });
      await frames();
      expect(card()).toBe(undefined);
    }
    // A second press goes to a different message, and the card stays away.
    await userEvent.click(slider(), { position: place(20) });
    await expect.poll(() => find('#own20').hasAttribute('data-nd-flash')).toBe(true);
    expect(card()).toBe(undefined);
    await away();
    await over(12);
    await away();
  });

  test('closes also for a message that the application loads, and its mark waits', async () => {
    let end: ((found: boolean) => void) | undefined;
    const onGo = vi.fn<(id: string) => Promise<boolean>>(
      () =>
        new Promise((resolve) => {
          end = resolve;
        }),
    );
    await page.viewport(1000, 600);
    await render(<List from={10} rail={<MessageRail messages={many(30)} onGo={onGo} />} />);
    await expect.poll(isShown).toBe(true);
    await away();
    await over(3);
    await userEvent.click(slider(), { position: place(3) });
    await expect.poll(card).toBe(undefined);
    expect(onGo.mock.calls.map(([id]) => id)).toEqual(['own3']);
    expect(slider().dataset['waiting']).toBe('');
    end?.(true);
    await expect.poll(() => slider().dataset['waiting']).toBe(undefined);
    await away();
  });

  test('the keys show it again without a move of the pointer', async () => {
    await start(undefined);
    // Firefox finds a new rail only after a picture.
    await over(12);
    await userEvent.click(slider(), { position: place(12) });
    await expect.poll(card).toBe(undefined);
    await userEvent.keyboard('{ArrowUp}');
    await expect.poll(card).toBe(`12 of 30${textOf(11)}`);
  });

  test.runIf(server.browser === 'chromium')('a pull shows it, and its end closes it', async () => {
    await start(undefined);
    const box = slider().getBoundingClientRect();
    const outer = window.frameElement?.getBoundingClientRect();
    const mouse = (
      type: 'mouseMoved' | 'mousePressed' | 'mouseReleased',
      index: number,
      buttons: number,
    ): Promise<unknown> =>
      cdp().send('Input.dispatchMouseEvent', {
        type,
        x: (outer?.left ?? 0) + box.left + place(index).x,
        y: (outer?.top ?? 0) + box.top + place(index).y,
        button: buttons || type === 'mouseReleased' ? 'left' : 'none',
        buttons,
        clickCount: 1,
      });
    await mouse('mouseMoved', 5, 0);
    await mouse('mousePressed', 5, 1);
    for (const index of [6, 9]) {
      await mouse('mouseMoved', index, 1);
      await expect
        .poll(card)
        .toBe(`${String(index + 1)} of 30${index % 2 === 0 ? '16:42' : ''}${textOf(index)}`);
    }
    await mouse('mouseReleased', 9, 0);
    await expect.poll(card).toBe(undefined);
    await mouse('mouseMoved', 11, 0);
    await frames();
    expect(card()).toBe(undefined);
    expect(value()).toBe(`10 of 30: ${textOf(9)}`);
    await away();
  });
});

describe('the preview of a card', () => {
  test('is asked one time for each card, and never for all marks or while an answer grows', async () => {
    await page.viewport(1000, 600);
    const messages = many(500);
    const asked = vi.fn<(id: string) => void>();
    // Each render has a new function and a new list, as in many applications.
    const all = (lines: number): ReactElement => (
      <div className="box">
        <Conversation
          rail={
            <MessageRail
              messages={[...messages]}
              preview={(id) => {
                asked(id);
                return { reply: `The answer to ${id}` };
              }}
            />
          }
        >
          {messages.slice(0, 40).map(({ id, text }) => (
            <Message key={id} id={id} from="user">
              {text}
            </Message>
          ))}
          <Message from="assistant">
            {Array.from({ length: lines }, (_, line) => (
              <p key={line}>One line</p>
            ))}
          </Message>
        </Conversation>
      </div>
    );
    const screen = await render(all(1));
    await expect.poll(isShown).toBe(true);
    await away();
    asked.mockClear();
    for (let lines = 2; lines < 12; lines += 1) await screen.rerender(all(lines));
    await userEvent.wheel(view(), { delta: { y: -300 } });
    await frames();
    expect(asked).not.toHaveBeenCalled();
    view().focus();
    await userEvent.keyboard('{Tab}');
    await expect.poll(() => part('reply')?.textContent).toContain('The answer to own');
    expect(asked).toHaveBeenCalledTimes(1);
    for (let lines = 12; lines < 20; lines += 1) await screen.rerender(all(lines));
    expect(asked).toHaveBeenCalledTimes(1);
    await userEvent.keyboard('{Home}{ArrowDown}');
    await expect.poll(() => part('reply')?.textContent).toBe('The answer to own1');
    expect(asked.mock.calls.slice(1)).toEqual([['own0'], ['own1']]);
    // The same card, a second time
    await userEvent.keyboard('{Escape}');
    await expect.poll(card).toBe(undefined);
    expect(asked).toHaveBeenCalledTimes(3);
  });

  test.each(['paper', 'transit'])(
    'has the message, its answer and the place, in one height: %s',
    async (look) => {
      setLook(look, 'light');
      const replies = ['A short one.', 'A long answer about the build. '.repeat(20), 'x'.repeat(5000)];
      const long = many(30, (n) => (n === 5 ? 'averylongword'.repeat(60) : textOf(n)));
      await start((id) => ({ reply: replies[Number(id.slice(3)) % 3] }), long);
      const heights = new Set<number>();
      for (const index of [3, 4, 5]) {
        await over(index);
        const [box, text, reply, facts] = ['card', 'text', 'reply', 'facts'].map(
          (name) => part(name)?.getBoundingClientRect() ?? new DOMRect(),
        );
        heights.add(Math.round(box?.height ?? 0));
        expect(text?.bottom).toBeLessThanOrEqual(reply?.top ?? 0);
        expect(reply?.bottom).toBeLessThanOrEqual(facts?.top ?? 0);
        expect(facts?.bottom).toBeLessThanOrEqual((box?.bottom ?? 0) - 6);
        for (const each of [text, reply]) {
          // Two lines at most, and nothing goes out at the side.
          expect(each?.height).toBeLessThanOrEqual(40);
          expect(each?.right).toBeLessThanOrEqual((box?.right ?? 0) - 8);
        }
        expect(part('facts')?.textContent).toBe(
          `${String(index + 1)} of 30${index % 2 === 0 ? '16:42' : ''}`,
        );
        expect(getComputedStyle(part('reply') ?? document.body).color).not.toBe(
          getComputedStyle(part('text') ?? document.body).color,
        );
      }
      expect(heights.size).toBe(1);
      await expectNoFaults();
      await away();
    },
  );

  test('can give the text of a message with only a file, and a screen reader hears the answer', async () => {
    await start(
      (id) => (id === 'own4' ? { text: 'plan.pdf', reply: 'The plan  has\n four steps.' } : { text: '' }),
      many(30, () => ''),
    );
    await over(4);
    expect(part('text')?.textContent).toBe('plan.pdf');
    expect(part('reply')?.textContent).toBe('The plan has four steps.');
    expect(value()).toBe('5 of 30, 16:42: plan.pdf. Answer: The plan has four steps.');
    await over(5);
    expect(part('text')?.textContent).toBe('Your message');
    expect(part('reply')).toBeNull();
    expect(value()).toBe('6 of 30: Your message');
    await away();
    expect(value()).not.toContain('Answer');
  });

  test.each([
    [
      'throws',
      (): never => {
        throw new Error('No answer');
      },
    ],
    ['gives nothing', (): undefined => undefined],
    ['gives a wrong value', (): unknown => ({ text: 4, reply: { a: 1 } })],
    ['gives a promise', (): unknown => Promise.resolve({ reply: 'Later' })],
  ])('a function that %s leaves the message', async (_, wrong) => {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- an application in JavaScript
    await start(wrong as MessageRailProps['preview']);
    await over(4);
    expect(part('text')?.textContent).toBe(textOf(4));
    expect(part('reply')).toBeNull();
    await over(9);
    expect(part('text')?.textContent).toBe(textOf(9));
    await away();
  });

  test('from right to left, each text has its own direction', async () => {
    document.documentElement.dir = 'rtl';
    await start(() => ({ text: 'Why?', reply: 'كان القرص ممتلئا' }));
    await over(4);
    expect(getComputedStyle(part('text') ?? document.body).direction).toBe('ltr');
    expect(getComputedStyle(part('reply') ?? document.body).direction).toBe('rtl');
    expect(getComputedStyle(part('facts')?.firstElementChild ?? document.body).direction).toBe('ltr');
    expect(part('card')?.getBoundingClientRect().left).toBeGreaterThanOrEqual(
      slider().getBoundingClientRect().right,
    );
    await away();
    document.documentElement.removeAttribute('dir');
  });
});
