// The first wish of a reader to go up from the end. A browser can start with a step of less than a pixel, and a write of the
// place in this moment stops its scroll.
import { StrictMode, type ReactElement } from 'react';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, Message } from '../src/index.ts';
import { App, find, isAtEnd, picture, quiet, Server, still, topOf, view, wait } from './history.tsx';

const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;

interface Part {
  open: (change?: (atEnd: boolean) => void) => Promise<void>;
}
const lines = (count: number): ReactElement[] =>
  Array.from({ length: count }, (_, line) => <p key={line}>Line {line}</p>);
const parts: [string, Part][] = [
  [
    'Conversation',
    {
      open: async (change) => {
        await render(
          <StrictMode>
            <div className="box">
              <Conversation onAtEndChange={change}>
                {Array.from({ length: 60 }, (_, number) => (
                  <Message key={number} id={`m${String(number)}`} from={number % 2 ? 'assistant' : 'user'}>
                    {lines(1 + (number % 7) * 2)}
                  </Message>
                ))}
              </Conversation>
            </div>
          </StrictMode>,
        );
      },
    },
  ],
  [
    'ConversationPages',
    {
      open: async (change) => {
        const from = new Server(300);
        await render(<App read={from.read} onAtEndChange={change} />);
        await quiet(from);
      },
    },
  ],
];

const last = (): HTMLElement => {
  const all = document.querySelectorAll<HTMLElement>('.nd-message .nd-message-body');
  const body = all[all.length - 1];
  if (!body) throw new Error('No message');
  return body;
};
const grow = (body = last()): void =>
  body.append(Object.assign(document.createElement('p'), { textContent: 'One more line' }));

describe.each(parts)('%s', (_name, { open }) => {
  const start = async (change?: (atEnd: boolean) => void): Promise<void> => {
    await page.viewport(700, 600);
    await open(change);
    await expect.poll(() => view().scrollTop).toBeGreaterThan(500);
    await still();
    expect(isAtEnd()).toBe(true);
  };

  test('one turn of the wheel leaves the end', async () => {
    await start();
    await userEvent.wheel(view(), { delta: { y: -400 } });
    await expect.poll(toGo).toBeGreaterThan(300);
    await still();
    expect(toGo()).toBeGreaterThan(300);
    // Nothing brings the reader back.
    await wait(300);
    expect(toGo()).toBeGreaterThan(300);
  });

  test.each(['PageUp', 'ArrowUp'])('one press of %s leaves the end', async (key) => {
    await start();
    view().focus();
    expect(document.activeElement).toBe(view());
    // WebKit scrolls only while the key is down.
    await userEvent.keyboard(`{${key}>}`);
    await wait(200);
    await userEvent.keyboard(`{/${key}}`);
    await expect.poll(toGo).toBeGreaterThan(20);
    await still();
    await wait(300);
    expect(toGo()).toBeGreaterThan(20);
  });

  test('a first step of one pixel is not lost while the answer grows', async () => {
    const change = vi.fn<(atEnd: boolean) => void>();
    await start(change);
    const row = last();
    const before = topOf(row);
    const wheel = new WheelEvent('wheel', { deltaY: -40, bubbles: true });
    const goal = view().scrollTop - 1;
    view().dispatchEvent(wheel);
    view().scrollTop = goal;
    await picture();
    // A message above gets its real height, and the answer below grows.
    find('.nd-message:nth-last-child(6 of .nd-message)').style.minBlockSize = '400px';
    grow();
    await picture();
    await picture();
    expect(Math.abs(topOf(row) - before - 1)).toBeLessThanOrEqual(1);
    expect(change).not.toHaveBeenCalled();
    view().scrollTop -= 60;
    await wait(300);
    expect(Math.abs(topOf(row) - before - 61)).toBeLessThanOrEqual(1);
    grow();
    await wait(50);
    expect(Math.abs(topOf(row) - before - 61)).toBeLessThanOrEqual(1);
    expect(change).toHaveBeenLastCalledWith(false);
  });

  test('a turn in the moment when the list draws the messages above moves the text only by its way', async () => {
    await page.viewport(700, 600);
    // Chromium holds the text alone, so there the list draws nothing.
    let turned = false;
    let before = 0;
    let after = 0;
    const watch = new MutationObserver(() => {
      if (turned || !document.querySelector('.nd-message[style*="content-visibility"]')) return;
      turned = true;
      const row = last();
      before = topOf(row);
      const goal = view().scrollTop - 12;
      view().dispatchEvent(new WheelEvent('wheel', { deltaY: -12, bubbles: true }));
      view().scrollTop = goal;
      after = topOf(row);
    });
    watch.observe(document.documentElement, { subtree: true, attributeFilter: ['style'] });
    onTestFinished(() => watch.disconnect());
    await open();
    await wait(500);
    if (!turned) return;
    expect(after - before).toBeCloseTo(12, 0);
    expect(toGo()).toBeGreaterThan(8);
    expect(toGo()).toBeLessThan(16);
    expect(Math.abs(topOf(last()) - before - 12)).toBeLessThanOrEqual(1);
  });

  test('if nothing moved, the list follows again', async () => {
    const change = vi.fn<(atEnd: boolean) => void>();
    await start(change);
    // For example, a box in a message took the wheel.
    const wheel = new WheelEvent('wheel', { deltaY: -40, bubbles: true, cancelable: true });
    view().dispatchEvent(wheel);
    // WebKit for Windows also scrolls for an event that a script made.
    if (view().scrollTop < view().scrollHeight - view().clientHeight - 2) return;
    for (let step = 0; step < 4; step += 1) {
      grow();
      await picture();
    }
    await expect.poll(toGo).toBeLessThan(2);
    grow();
    await expect.poll(toGo).toBeLessThan(2);
    expect(change).not.toHaveBeenCalled();
  });
});
