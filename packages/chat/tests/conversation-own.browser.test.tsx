// A `Conversation` where the application controls the place of the reader.
import { createRef, type ReactElement } from 'react';
import { afterEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, Message, MessageRail, type ConversationProps } from '../src/index.ts';
import { expectNoFaults } from './setup.ts';
import './story.css';

function frame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });
}
async function frames(count = 6): Promise<void> {
  for (let step = 0; step < count; step += 1) await frame();
}
function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
const view = (): HTMLElement => find('.nd-conversation-view');
const nothing = (): void => undefined;

/** Counts each scroll of a script. */
function watchScrolls(): string[] {
  const calls: string[] = [];
  vi.spyOn(Element.prototype, 'scrollTop', 'set').mockImplementation(() => calls.push('scrollTop'));
  for (const name of ['scrollTo', 'scrollBy', 'scrollIntoView'] as const)
    vi.spyOn(Element.prototype, name).mockImplementation(() => calls.push(name));
  return calls;
}
/** Each element with its class and its attributes. */
const design = (): string[] =>
  [...document.querySelectorAll('.nd-conversation, .nd-conversation *')].map((element) =>
    [
      element.tagName,
      ...[...element.attributes]
        // The edge of the dock depends on the place, and this list is at its start.
        .filter(({ name }) => !/^(id|aria-labelledby|style|data-edge)$/.test(name))
        .map(({ name, value }) => `${name}=${value}`)
        .toSorted(),
    ].join(' '),
  );
const said = (): string | null => find('output').textContent;
afterEach(() => {
  vi.restoreAllMocks();
});

const messages = (from: number, to: number, lines = 3): ReactElement[] =>
  Array.from({ length: to - from }, (_, at) => from + at).map((number) => (
    <Message key={number} id={`m${String(number)}`} from={number % 2 === 0 ? 'user' : 'assistant'}>
      {Array.from({ length: lines }, (_, line) => (
        <p key={line}>
          Line {line} of message {number}
        </p>
      ))}
    </Message>
  ));

type Own = Extract<ConversationProps, { place: 'own' }>;
const App = ({
  from = 0,
  to = 30,
  lines,
  ...rest
}: Partial<Own> & { from?: number; to?: number; lines?: number }): ReactElement => (
  <div className="box">
    <Conversation place="own" atEnd={false} onToEnd={nothing} {...rest}>
      {messages(from, to, lines)}
    </Conversation>
  </div>
);

test('it never scrolls, whatever comes in', async () => {
  await page.viewport(700, 600);
  const calls = watchScrolls();
  const screen = await render(<App atEnd dock={<p>One line</p>} />);
  await frames();
  expect(view().scrollTop).toBe(0);
  await screen.rerender(<App atEnd to={40} dock={<p>One line</p>} />);
  await screen.rerender(<App atEnd from={-20} to={40} lines={5} dock={<textarea rows={9} />} />);
  await frames();
  find('#m0').tabIndex = -1;
  find('#m0').focus({ preventScroll: true });
  await userEvent.click(page.getByRole('textbox'));
  await screen.rerender(<App to={40} />);
  await frames();
  await userEvent.click(page.getByRole('button', { name: 'Go to the newest message' }));
  await frames();
  expect(calls).toEqual([]);
});

test('the application gets both elements, each event of the box, and the attributes', async () => {
  await page.viewport(700, 600);
  const [box, list, outer] = [
    createRef<HTMLElement>(),
    createRef<HTMLElement>(),
    createRef<HTMLDivElement>(),
  ];
  const scroll = vi.fn<() => void>();
  const wheel = vi.fn<() => void>();
  await render(
    <div className="box">
      <Conversation
        ref={outer}
        place="own"
        atEnd={false}
        onToEnd={nothing}
        scrollRef={box}
        listRef={list}
        className="mine"
        id="history"
        aria-busy
        onScroll={scroll}
        onWheel={wheel}
      >
        {messages(0, 30)}
      </Conversation>
    </div>,
  );
  expect(box.current).toBe(view());
  expect(box.current?.id).toBe('history');
  expect(box.current?.getAttribute('aria-busy')).toBe('true');
  expect(list.current).toBe(find('.nd-conversation-list'));
  expect(outer.current?.classList.contains('mine')).toBe(true);
  expect(box.current?.classList.contains('mine')).toBe(false);
  await userEvent.wheel(view(), { delta: { y: 200 } });
  await expect.poll(() => scroll.mock.calls.length).toBeGreaterThan(0);
  expect(wheel).toHaveBeenCalled();
});

test('the button to the end calls the application, and the focus stays in the list', async () => {
  await page.viewport(700, 600);
  const toEnd = vi.fn<() => void>();
  const button = page.getByRole('button', { name: 'Go to the newest message' });
  const screen = await render(<App onToEnd={toEnd} />);
  await button.click();
  expect(toEnd).toHaveBeenCalledTimes(1);
  expect(document.activeElement).toBe(view());
  await screen.rerender(<App atEnd onToEnd={toEnd} />);
  await expect.element(button).not.toBeInTheDocument();
  await screen.rerender(<App atEnd toEndButton newMessages={2} onToEnd={toEnd} />);
  await expect
    .element(page.getByRole('button', { name: 'Go to the newest message, 2 new messages' }))
    .toBeVisible();
  await screen.rerender(<App toEndButton={false} />);
  await expect.element(button).not.toBeInTheDocument();
});

test('it looks the same as the normal form', async () => {
  await page.viewport(700, 600);
  const parts = {
    start: <p>Start</p>,
    end: <p>End</p>,
    dock: <p>Dock</p>,
    size: 'large',
    label: 'Chat',
    toEndButton: true,
  } as const;
  const screen = await render(<App {...parts} atEnd />);
  await frames();
  const own = design();
  const room = view().style.getPropertyValue('--nd-conversation-dock');
  await screen.unmount();
  await render(
    <div className="box">
      <Conversation {...parts}>{messages(0, 30)}</Conversation>
    </div>,
  );
  await frames();
  expect(own).toEqual(design());
  expect(room).toBe(view().style.getPropertyValue('--nd-conversation-dock'));
  expect(room).not.toBe('');
});

test('only a message at the end is news for a screen reader', async () => {
  await page.viewport(700, 600);
  const screen = await render(<App to={10} />);
  // The reader goes down through a long history.
  await screen.rerender(<App to={20} />);
  await frames();
  expect(said()).toBe('');
  await screen.rerender(<App to={20} atEnd />);
  await screen.rerender(<App to={22} atEnd />);
  await expect.poll(said).toContain('message 21');
});

test('the rail asks the application for each message, also for one in the page', async () => {
  await page.viewport(1000, 600);
  const go = vi.fn<(id: string) => void>();
  const own = Array.from({ length: 15 }, (_, index) => ({ id: `m${String(index * 2)}`, text: 'Why?' }));
  const calls = watchScrolls();
  await render(<App rail={<MessageRail messages={own} onGo={(id) => go(id)} />} />);
  const slider = page.getByRole('slider');
  await expect.element(slider).toBeVisible();
  find('[role="slider"]').focus();
  await userEvent.keyboard('{Home}{ArrowDown}{ArrowDown}{Enter}');
  expect(go).toHaveBeenCalledExactlyOnceWith('m4');
  expect(calls).toEqual([]);
  await expectNoFaults();
});
