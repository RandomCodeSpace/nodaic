import { createRef, StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, type ConversationControl } from '../src/components/talk.tsx';
import type { ConversationPlace } from '../src/components/talk-place.ts';
import type { Entry } from '../src/components/talk-entries.ts';
import './talk.css';
import { setLook } from './setup.ts';

const words = 'The first worker claims all messages before the second one gets a turn. ';
const turn = (at: number): Entry[] => [
  { kind: 'user', id: `u${String(at)}`, text: `Question ${String(at)}` },
  {
    kind: 'answer',
    id: `a${String(at)}`,
    text: Array.from(
      { length: 12 },
      (_, part) => `Part ${String(at)}.${String(part)} ${words.repeat(3)}`,
    ).join('\n\n'),
  },
];
const turns = (from: number, to: number): Entry[] =>
  Array.from({ length: to - from }, (_, at) => turn(from + at)).flat();

const view = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-conversation-view');
  if (!found) throw new Error('No view');
  return found;
};
/** The space of the list above its first line */
const space = 20;
/** The distance of a paragraph from the start of the view. */
const topOf = (text: string): number => {
  const found = [...view().querySelectorAll('.nd-typed')].find((one) => one.textContent.startsWith(text));
  return (found?.getBoundingClientRect().top ?? Number.NaN) - view().getBoundingClientRect().top;
};
/** The first paragraph that starts in the view, and with these words. */
const firstWords = (start = ''): string => {
  const found = [...view().querySelectorAll('.nd-typed')].find(
    (one) =>
      one.textContent.startsWith(start) &&
      one.getBoundingClientRect().top >= view().getBoundingClientRect().top,
  );
  return found?.textContent.split(' ').slice(0, 2).join(' ') ?? '';
};
const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
const rest = (): Promise<void> => new Promise((done) => void setTimeout(done, 300));
const turnWheel = (y: number): Promise<void> => userEvent.wheel(view(), { delta: { y } });

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('the place of the reader', () => {
  test('is kept also when the conversation goes away while it moves', async () => {
    const talk = <Conversation memory="moves" entries={turns(0, 40)} />;
    const screen = await render(talk, { wrapper: Box });
    await rest();
    await turnWheel(-4000);
    // Not at rest: the list keeps its place only after some time without a scroll.
    await expect.poll(toGo).toBeGreaterThan(2500);
    const text = firstWords();
    const top = topOf(text);
    await screen.rerender(<p>Another page</p>);
    await screen.rerender(talk);
    await rest();
    expect(Math.abs(topOf(text) - top)).toBeLessThan(2);
  });

  test('is plain data, also in the middle of a long answer, and a new page starts there', async () => {
    const control = createRef<ConversationControl>();
    const screen = await render(<Conversation control={control} entries={turns(0, 40)} />, { wrapper: Box });
    await rest();
    expect(control.current?.place()).toBe('end');
    await turnWheel(-5000);
    await rest();
    // The turn can end at a question: WebKit moves in steps, and the list measures its entries on the way.
    view().scrollBy(0, topOf(firstWords('Part')) + 30);
    await rest();
    const text = firstWords();
    const top = topOf(text);
    const json = JSON.stringify(control.current?.place());
    expect(json).toMatch(/"id":"a\d+"/);
    await screen.unmount();
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the application gives back what it got
    const place = JSON.parse(json) as ConversationPlace;
    await render(<Conversation control={control} place={place} entries={turns(0, 40)} />, { wrapper: Box });
    expect(Math.abs(topOf(text) - top)).toBeLessThan(2);
    await rest();
    expect(Math.abs(topOf(text) - top)).toBeLessThan(2);
    expect(JSON.stringify(control.current?.place())).toBe(json);
  });

  test('an application can give a place without a part', async () => {
    await render(<Conversation place={{ id: 'a20', offset: 300 }} entries={turns(0, 40)} />, {
      wrapper: Box,
    });
    await rest();
    const [first, second] = [topOf('Part 20.0'), topOf('Part 20.5')];
    expect(Math.round(first)).toBe(space - 300);
    expect(second).toBeGreaterThan(0);
  });

  test('waits for the page that has it', async () => {
    const older = { state: 'loading', onLoad: () => undefined } as const;
    const control = createRef<ConversationControl>();
    const place = { id: 'a5', part: '3', offset: 10 };
    const talk = (from: number): ReactElement => (
      <Conversation
        control={control}
        memory="waits"
        place={place}
        entries={turns(from, 40)}
        older={from > 0 ? older : undefined}
      />
    );
    const screen = await render(talk(30), { wrapper: Box });
    await rest();
    expect(toGo()).toBeLessThan(2);
    // The next visit must not lose it.
    expect(control.current?.place()).toEqual(place);
    await screen.rerender(<p>Another page</p>);
    await screen.rerender(talk(30));
    expect(control.current?.place()).toEqual(place);
    await screen.rerender(talk(0));
    await expect.poll(() => Math.round(topOf('Part 5.3'))).toBe(space - 10);
    await rest();
    expect(Math.round(topOf('Part 5.3'))).toBe(space - 10);
  });

  test('waits in an empty list, but not after the reader moved, and not for an entry that is gone', async () => {
    const older = { state: 'loading', onLoad: () => undefined } as const;
    const place = { id: 'a5', offset: 0 };
    const screen = await render(<Conversation place={place} entries={[]} older={older} />, { wrapper: Box });
    await screen.rerender(<Conversation place={place} entries={turns(0, 40)} />);
    await expect.poll(() => Math.round(topOf('Part 5.0'))).toBe(space);
    await screen.unmount();

    const moved = await render(<Conversation place={place} entries={turns(20, 40)} older={older} />, {
      wrapper: Box,
    });
    await rest();
    await turnWheel(-1000);
    await rest();
    const text = firstWords();
    const top = topOf(text);
    await moved.rerender(<Conversation place={place} entries={turns(0, 40)} />);
    await rest();
    expect(Math.abs(topOf(text) - top)).toBeLessThan(2);
    await moved.unmount();

    const control = createRef<ConversationControl>();
    await render(
      <Conversation control={control} place={{ id: 'gone', offset: 0 }} entries={turns(0, 40)} />,
      {
        wrapper: Box,
      },
    );
    await rest();
    expect(control.current?.place()).toBe('end');
    expect(toGo()).toBeLessThan(2);
  });

  test.each([true, false])('stops at the end of its entry, and the entry is there: %s', async (isThere) => {
    const place = { id: 'a20', offset: 99_999 };
    const screen = await render(
      <Conversation
        place={place}
        entries={isThere ? turns(0, 40) : turns(30, 40)}
        older={{ state: 'more', onLoad: () => undefined }}
      />,
      { wrapper: Box },
    );
    if (!isThere) {
      await rest();
      await screen.rerender(<Conversation place={place} entries={turns(0, 40)} />);
    }
    await rest();
    const next = topOf('Question 21');
    expect(next).toBeGreaterThanOrEqual(-2);
    expect(next).toBeLessThan(80);
  });
});
