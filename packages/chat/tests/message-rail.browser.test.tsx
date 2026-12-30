import { type ReactElement } from 'react';
import { expect, test } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { finger } from '../../ui/tests/finger.ts';
import { Composer, Conversation, Message, MessageRail, type ConversationProps } from '../src/index.ts';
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

test('older and new messages keep the mark correct', async () => {
  await page.viewport(1000, 600);
  const screen = await render(<List />);
  await expect.poll(isShown).toBe(true);
  await userEvent.wheel(view(), { delta: { y: -2500 } });
  await frames();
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

/** The left and right edge of the text of the messages, without the space of a message around it. */
function textEdges(): number[] {
  const { left, right } = find('.nd-message').getBoundingClientRect();
  return [left + 8, right - 8];
}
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
    const text = textEdges();
    expect(edges('.nd-composer')).toEqual(text);
    await screen.unmount();
    const other = await render(<List {...size} dock={field} />);
    find('.box').style.blockSize = '560px';
    await (width < 576 ? frames() : expect.poll(isShown).toBe(true));
    expect(textEdges()).toEqual(text);
    expect(edges('.nd-composer')).toEqual(text);
    if (isShown()) {
      const [start = 0, end = 0] = text;
      const [first = 0, last = 0] = edges('.nd-conversation');
      // The area of the press and the marks in it
      for (const [left = 0, right = 0] of [edges('[role="slider"]'), edges('.nd-message-rail-marks')]) {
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
