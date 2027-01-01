import { StrictMode, useState, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { markdown } from '../src/markdown.ts';
import { Conversation } from '../src/components/talk.tsx';
import type { Entry } from '../src/components/talk-entries.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}
/** Questions with answers of very different heights */
const talkOf = (from: number, to: number): Entry[] =>
  Array.from({ length: to - from }, (_, at): Entry[] => {
    const number = String(from + at);
    return [
      { kind: 'user', id: `own ${number}`, text: `Question ${number}`, time: Date.now() },
      { kind: 'answer', id: `first ${number}`, text: 'I look at it.' },
      {
        kind: 'answer',
        id: `answer ${number}`,
        text: `Result **${number}**\n\n${'A line of the answer.\n\n'.repeat(1 + (at % 5) * 4)}`,
      },
    ];
  }).flat();

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const view = (): HTMLElement => find('.nd-conversation-view');
const slider = (): HTMLElement => find('[role="slider"]');
const isShown = (): boolean => (document.querySelector('[role="slider"]')?.getClientRects().length ?? 0) > 0;
const card = (): string | undefined => document.querySelector('.nd-message-rail-card')?.textContent;
const said = (): string => slider().getAttribute('aria-valuetext') ?? '';
const now = (): number => Number(slider().getAttribute('aria-valuenow'));
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-id="${id}"]`);
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
const topOf = (id: string): number =>
  (byId(id)?.getBoundingClientRect().top ?? NaN) - view().getBoundingClientRect().top;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1200, 800);
});

describe('the marks at the side of a conversation from data', () => {
  test('are one for each message of the person, and follow the reader', async () => {
    const screen = await render(<Conversation entries={talkOf(0, 200)} format={markdown} />, {
      wrapper: Box,
    });
    await wait(100);
    expect(document.querySelector('[role="slider"]')).toBeNull();
    await screen.rerender(<Conversation entries={talkOf(0, 200)} format={markdown} rail />);
    await expect.poll(isShown).toBe(true);
    expect(slider().getAttribute('aria-valuemax')).toBe('200');
    expect(now()).toBe(200);
    expect(said()).toContain('Question 199');
    // Only a part of the list is in the page, and each place has the right mark.
    for (const part of [0.7, 0.31, 0.32, 0.05, 0]) {
      view().scrollTop = view().scrollHeight * part;
      await wait(350);
      const line = view().clientHeight * 0.34;
      const numbers = [...document.querySelectorAll<HTMLElement>('.nd-talk-user')]
        .filter((one) => one.getBoundingClientRect().top - view().getBoundingClientRect().top <= line)
        .map(({ dataset }) => Number(dataset['id']?.slice(4)) + 1);
      const last = numbers.at(-1);
      if (last !== undefined) await expect.poll(now).toBe(last);
    }
    expect(now()).toBe(1);
    await expectNoFaults();
  });

  test('a card has the message and the result of its turn, and a press goes there', async () => {
    await render(<Conversation entries={talkOf(0, 60)} format={markdown} rail />, { wrapper: Box });
    await expect.poll(isShown).toBe(true);
    const box = slider().getBoundingClientRect();
    const mark = { x: box.width / 2, y: (box.height * 9.5) / 60 };
    await userEvent.hover(slider(), { position: mark });
    await expect.poll(card).toContain('Question 9');
    expect(card()).toContain('Result 9 A line of the answer.');
    await userEvent.click(slider(), { position: mark });
    await expect.poll(() => topOf('own 9')).toBeCloseTo(64, -1);
    expect(card()).toBeUndefined();
    expect(now()).toBe(10);
    // The keys go on from there, and the focus stays on the marks.
    slider().focus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{Enter}');
    await expect.poll(() => topOf('own 11')).toBeCloseTo(64, -1);
    expect(document.activeElement).toBe(slider());
  });

  test('a jump is right if the next messages get the same height as the ones before, after their first drawing', async () => {
    // A long code is cut only after its first drawing.
    const code = Array.from({ length: 10 }, (_, at) => `${String(at)} ${'x'.repeat(1600)}`).join('\n');
    const entries = Array.from({ length: 12 }, (_, at): Entry[] => [
      { kind: 'user', id: `own ${String(at)}`, text: `Question ${String(at)}` },
      { kind: 'answer', id: `answer ${String(at)}`, text: `Result\n\n\`\`\`text\n${code}\n\`\`\`` },
    ]).flat();
    await render(<Conversation entries={entries} format={markdown} rail />, { wrapper: Box });
    await expect.poll(isShown).toBe(true);
    slider().focus();
    for (const [keys, id] of [
      ['{Home}{ArrowDown}{Enter}', 'own 1'],
      ['{End}{ArrowUp}{ArrowUp}{Enter}', 'own 9'],
      ['{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{Enter}', 'own 5'],
    ] as const) {
      await userEvent.keyboard(keys);
      await wait(300);
      expect(topOf(id), id).toBeCloseTo(64, -1);
    }
  }, 15_000);

  test('has also the messages that the list does not have, and goes to them as soon as they are there', async () => {
    const all = Array.from({ length: 100 }, (_, at) => ({
      id: `own ${String(at)}`,
      text: `Question ${String(at)}`,
    }));
    const onGo = vi.fn();
    const waits: (() => void)[] = [];
    const Parts = (): ReactElement => {
      const [from, setFrom] = useState(90);
      return (
        <Conversation
          entries={talkOf(from, 100)}
          rail={{
            messages: all,
            onGo: async (id) => {
              onGo(id);
              await new Promise<void>((resolve) => {
                waits.push(resolve);
              });
              setFrom(0);
              return true;
            },
          }}
        />
      );
    };
    await render(<Parts />, { wrapper: Box });
    await expect.poll(isShown).toBe(true);
    expect(now()).toBe(100);
    slider().focus();
    await userEvent.keyboard('{Home}{ArrowDown}{Enter}');
    expect(onGo).toHaveBeenCalledExactlyOnceWith('own 1');
    await expect.poll(() => slider().hasAttribute('data-waiting')).toBe(true);
    waits[0]?.();
    await expect.poll(() => slider().hasAttribute('data-waiting')).toBe(false);
    // The browser says a scroll only with its next picture.
    await expect.poll(now).toBe(2);
    expect(topOf('own 1')).toBeCloseTo(64, -1);
  });

  test('are not there in a short conversation and on a phone', async () => {
    await render(<Conversation entries={talkOf(0, 3)} rail />, { wrapper: Box });
    await wait(200);
    expect(document.querySelector('[role="slider"]')).toBeNull();
  });
});
