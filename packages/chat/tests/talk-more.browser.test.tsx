import { CopyIcon } from '@nodaic/ui';
import { createRef, StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { markdown } from '../src/markdown.ts';
import { Conversation, type ConversationControl, type OpenEntries } from '../src/components/talk.tsx';
import type { Entry, OwnEntry, StepEntry } from '../src/components/talk-entries.ts';
import { plainText } from '../src/components/plain-text.tsx';
import type { TextFormat } from '../src/components/text-format.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

const byId = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-id="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const has = (id: string): boolean => document.querySelector(`[data-id="${id}"]`) !== null;
const step = (id: string, more?: Partial<StepEntry>): StepEntry => ({
  kind: 'step',
  id,
  action: 'Read',
  subject: `${id}.go`,
  ...more,
});

/** Where the words of an entry start, from the start of the turn. */
const startOf = (id: string): number => {
  const range = document.createRange();
  const node = document.createTreeWalker(byId(id), NodeFilter.SHOW_TEXT).nextNode();
  if (node) range.selectNodeContents(node);
  return Math.round(range.getBoundingClientRect().left - byId('all').getBoundingClientRect().left);
};
const card = ({ id }: OwnEntry): ReactElement => <b>Card {id}</b>;
const high = (): ReactElement => (
  <div ref={(element) => element?.style.setProperty('block-size', '900px')}>Log</div>
);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('what a turn can hold', () => {
  const entries: Entry[] = [
    {
      kind: 'turn',
      id: 'all',
      text: '2 turns',
      open: true,
      steps: [
        step('one'),
        { kind: 'line', id: 'pause', text: '3m 20s waiting on you' },
        {
          kind: 'turn',
          id: 'inner',
          text: 'Wrote the docs',
          took: 250_000,
          parts: [{ id: 'files', text: '3 files', added: 5, removed: 1 }],
          steps: [step('deep', { steps: [step('deeper')] })],
        },
        { kind: 'own', id: 'card' },
        step('two'),
      ],
    },
  ];

  test('has words, turns and parts of the application between its steps, and can be open from the start', async () => {
    const onOpenChange = vi.fn();
    const screen = await render(<Conversation entries={entries} own={card} onOpenChange={onOpenChange} />, {
      wrapper: Box,
    });
    await expect.element(page.getByText('Card card')).toBeVisible();
    // All words start in one line, and what is deeper starts more to the right.
    expect(['one', 'pause', 'inner', 'card', 'two'].map(startOf)).toEqual([24, 24, 24, 24, 24]);
    expect(byId('inner').textContent).toContain('4m 10s');
    await page.getByRole('button', { name: /^Wrote the docs/ }).click();
    expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'inner' }), true);
    await expect.poll(() => has('deep')).toBe(true);
    expect(startOf('deep')).toBe(48);
    await expectNoFaults();
    // The choice of the person is stronger than the one of the application.
    await page.getByRole('button', { name: /^2 turns/ }).click();
    expect(onOpenChange).toHaveBeenLastCalledWith(expect.objectContaining({ id: 'all' }), false);
    await screen.rerender(<Conversation entries={[...entries]} own={card} onOpenChange={onOpenChange} />);
    expect(has('one')).toBe(false);
  });

  test('a button at the end of a long content closes it, and goes back to its line', async () => {
    const many: Entry = { kind: 'turn', id: 'many', text: 'Many', steps: [] };
    const long: Entry[] = [
      { kind: 'answer', id: 'words', text: 'Some words.' },
      { ...many, steps: Array.from({ length: 80 }, (_, at) => step(`s${String(at)}`)) },
      { kind: 'turn', id: 'high', text: 'High', opens: true },
    ];
    await render(<Conversation entries={long} detail={high} />, {
      wrapper: Box,
    });
    for (const [name, id] of [
      [/^Many/, 'many'],
      [/^High/, 'high'],
    ] as const) {
      await page.getByRole('button', { name }).click();
      const less = page.getByRole('button', { name: 'Show less' });
      const view = document.querySelector('.nd-conversation-view');
      await expect
        .poll(() => {
          view?.scrollBy(0, 500);
          return less.elements().length;
        })
        .toBe(1);
      await less.click();
      await expect.element(less).not.toBeInTheDocument();
      await expect.element(page.getByRole('button', { name })).toHaveAttribute('aria-expanded', 'false');
      const box = byId(id).getBoundingClientRect();
      const room = view?.getBoundingClientRect() ?? box;
      expect(box.top).toBeGreaterThanOrEqual(room.top);
      expect(box.bottom).toBeLessThanOrEqual(room.bottom);
    }
  });
});

describe('what the application knows', () => {
  test('keeps the open entries in a place of the application', async () => {
    const stored: { now: OpenEntries } = { now: { 'kept turn': true } };
    const memory = {
      name: 'kept',
      read: () => stored.now,
      write: (open: OpenEntries) => {
        stored.now = open;
      },
    };
    const entries: Entry[] = [
      { kind: 'turn', id: 'kept turn', text: 'First', steps: [step('a')] },
      { kind: 'turn', id: 'other turn', text: 'Second', steps: [step('b')] },
    ];
    await render(<Conversation entries={entries} memory={memory} />, { wrapper: Box });
    expect([has('a'), has('b')]).toEqual([true, false]);
    await page.getByRole('button', { name: /^Second/ }).click();
    await page.getByRole('button', { name: /^First/ }).click();
    expect(stored.now).toEqual({ 'kept turn': false, 'other turn': true });
  });

  test('gets the element of each press', async () => {
    const onAction = vi.fn();
    const asked: Entry = {
      kind: 'asked',
      id: 'asked',
      question: 'Push it?',
      answer: 'Declined',
      tone: 'danger',
      by: 'Survey',
    };
    await render(
      <Conversation
        entries={[step('one', { subjectOpens: true }), asked]}
        actions={() => [{ value: 'fork', label: 'Fork', icon: <CopyIcon />, inRow: true }]}
        onAction={onAction}
      />,
      { wrapper: Box },
    );
    const subject = page.getByRole('button', { name: 'one.go' });
    await subject.click();
    expect(onAction).toHaveBeenLastCalledWith('subject', expect.anything(), { target: subject.element() });
    await userEvent.hover(byId('asked'));
    const fork = page.getByRole('button', { name: 'Fork' });
    await expect.element(fork).toBeVisible();
    const element = fork.element();
    await fork.click();
    expect(onAction).toHaveBeenLastCalledWith('fork', asked, { target: element });
    await userEvent.click(byId('asked'), { button: 'right' });
    await page.getByRole('menuitem', { name: 'Fork' }).click();
    expect(onAction).toHaveBeenLastCalledWith('fork', asked, { target: byId('asked') });
    expect(byId('asked').textContent).toContain('Survey');
  });

  test('a fault in one part leaves all others, and a person can try again', async () => {
    // React writes the fault to the console.
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    onTestFinished(() => errors.mockRestore());
    let isBroken = true;
    const own = ({ id }: OwnEntry): ReactElement => {
      if (isBroken && id === 'bad') throw new Error('No data');
      return <b>Card {id}</b>;
    };
    const good: Entry = { kind: 'own', id: 'good' };
    const screen = await render(<Conversation entries={[{ kind: 'own', id: 'bad' }, good]} own={own} />, {
      wrapper: Box,
    });
    await expect.element(page.getByText('Card good')).toBeVisible();
    expect(byId('bad').textContent).toContain('This part cannot be shown.');
    isBroken = false;
    await page.getByRole('button', { name: 'Try again' }).click();
    await expect.element(page.getByText('Card bad')).toBeVisible();
    isBroken = true;
    await screen.rerender(
      <Conversation entries={[{ kind: 'own', id: 'bad', height: 40 }, good]} own={own} />,
    );
    await expect.poll(() => byId('bad').textContent).toContain('This part cannot be shown.');
    isBroken = false;
    await screen.rerender(
      <Conversation entries={[{ kind: 'own', id: 'bad', height: 50 }, good]} own={own} />,
    );
    await expect.poll(() => byId('bad').textContent).toBe('Card bad');
  });
});

const turnWith = (state: 'running' | 'failed'): Entry[] => [
  { kind: 'turn', id: 'old', state: 'failed', text: 'The first one' },
  { kind: 'turn', id: 'now', state, text: 'The provider is not there' },
];
const answer = (id: string): Entry => ({ kind: 'answer', id, text: `The words of ${id}` });
const turn = (state: 'running' | 'done'): Entry => ({ kind: 'turn', id: 'turn', state, text: 'Works' });
const said = (): string => document.querySelector('[role=status], [aria-live]')?.textContent ?? '';

const breaks: TextFormat = {
  ...plainText,
  Block: ({ block }) => {
    if (block.text === 'bad') throw new Error('No form');
    return <p>{block.text}</p>;
  },
};

const talk = (text: string): Entry[] => [
  { kind: 'user', id: 'asks', text },
  { kind: 'answer', id: 'says', text },
  { kind: 'answer', id: 'good', text: 'All is well' },
];

test('a fault in the words of one entry leaves all others', async () => {
  const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  onTestFinished(() => errors.mockRestore());
  const screen = await render(<Conversation entries={talk('bad')} format={breaks} userFormat={breaks} />, {
    wrapper: Box,
  });
  await expect.element(page.getByText('All is well')).toBeVisible();
  expect(page.getByText(/^This part cannot be shown\./).elements()).toHaveLength(2);
  await page.getByRole('button', { name: 'Try again' }).first().click();
  // It has the same fault again, and the focus stays in the list.
  expect(document.activeElement?.closest('.nd-conversation-view')).not.toBeNull();
  await screen.rerender(<Conversation entries={talk('Better')} format={breaks} userFormat={breaks} />);
  expect(page.getByText('Better').elements()).toHaveLength(2);
  await expectNoFaults();
});

test('a message keeps its elements when its start comes later', async () => {
  const late: Entry[] = [
    step('two', { bar: { at: 5, took: 5 } }),
    { kind: 'answer', id: 'words', text: 'The words that a person selects' },
    { kind: 'turn', id: 'turn', text: 'Done', open: true, scale: { length: 10 }, steps: [step('in')] },
  ];
  const screen = await render(<Conversation entries={late} />, { wrapper: Box });
  const words = page.getByText('The words that a person selects').element();
  getSelection()?.selectAllChildren(words);
  const [article, two] = [words.closest('article'), byId('two')];
  const early: Entry[] = [
    { kind: 'user', id: 'asks', text: 'A question' },
    { kind: 'answer', id: 'first', text: 'The first words' },
    step('one'),
  ];
  await screen.rerender(<Conversation entries={[...early, ...late]} />);
  await expect.element(page.getByText('The first words')).toBeVisible();
  expect(page.getByText('The words that a person selects').element()).toBe(words);
  expect(byId('two')).toBe(two);
  expect(byId('one').closest('article')).toBe(article);
  expect(String(getSelection())).toBe('The words that a person selects');
  expect(byId('in').querySelector('.nd-lane')).not.toBeNull();
});

test('a file that nobody can open is a text', async () => {
  const files = [
    { id: 'gone', name: 'old.log', detail: '2 KB', opens: false },
    { id: 'there', name: 'new.log', detail: '3 KB' },
  ];
  const onAction = vi.fn();
  await render(
    <Conversation entries={[{ kind: 'user', id: 'asks', text: 'Read it', files }]} onAction={onAction} />,
    { wrapper: Box },
  );
  await expect.element(page.getByRole('button', { name: 'new.log 3 KB' })).toBeVisible();
  await expect.element(page.getByRole('button', { name: 'old.log' })).not.toBeInTheDocument();
  const [gone, there] = [...document.querySelectorAll<HTMLElement>('.nd-talk-file')];
  expect(gone?.textContent).toContain('old.log 2 KB');
  expect(gone?.offsetHeight).toBe(there?.offsetHeight);
  await userEvent.click(gone ?? document.body);
  expect(onAction).not.toHaveBeenCalled();
});

const showAsked = (entries: Entry[]): ReactElement => (
  <Conversation entries={entries} format={markdown} detail={() => <p>More</p>} />
);
const longWords =
  'Which package manager should the lockfile and the continuous integration of this project use from now on, and why';
const askedEntry = (question: string, reply: string, by?: string): Entry[] => [
  { kind: 'asked', id: 'asked', question, answer: reply, opens: true, ...(by && { by }) },
];

describe('a narrow place', () => {
  test.each([1000, 700, 390])(
    'has a question that opens in one line at %i px, and all of it after a press',
    async (width) => {
      await page.viewport(width, 700);
      const lineHeight = width === 390 ? 44 : 32;
      const part = (name: string): HTMLElement => {
        const found = byId('asked').querySelector<HTMLElement>(`.nd-talk-${name}`);
        if (!found) throw new Error(`No ${name}`);
        return found;
      };
      /** The end of its last word is not in view. */
      const isCut = (name: string): boolean => {
        const range = document.createRange();
        range.selectNodeContents(part(name).lastChild ?? part(name));
        return range.getBoundingClientRect().right > part(name).getBoundingClientRect().right + 1;
      };
      const screen = await render(showAsked(askedEntry(longWords, `${longWords}, in the end`)), {
        wrapper: Box,
      });
      expect(byId('asked').offsetHeight).toBeLessThanOrEqual(lineHeight);
      expect([isCut('title'), isCut('result')]).toEqual([true, true]);
      // A short part gives its room to the long one.
      await screen.rerender(showAsked(askedEntry(longWords, 'pnpm', 'Survey')));
      expect(byId('asked').offsetHeight).toBeLessThanOrEqual(lineHeight);
      expect([isCut('title'), isCut('result')]).toEqual([true, false]);
      await expectNoFaults();
      await page.getByRole('button', { name: longWords }).click();
      expect(isCut('title')).toBe(false);
      expect(byId('asked').textContent).toContain(longWords);
      const range = document.createRange();
      range.selectNodeContents(part('title'));
      expect(range.getBoundingClientRect().right).toBeLessThanOrEqual(
        byId('asked').getBoundingClientRect().right,
      );
      await screen.rerender(showAsked(askedEntry('Which one?', 'The new one')));
      await page.getByRole('button', { name: 'Which one?' }).click();
      expect([isCut('title'), isCut('result')]).toEqual([false, false]);
    },
  );

  test('keeps the buttons beside a message in one line, and the time is there only with the room for it', async () => {
    const entries: Entry[] = [
      { kind: 'user', id: 'asks', text: 'word '.repeat(60), time: Date.UTC(2026, 0, 1, 12) },
    ];
    const actions = ['Copy', 'Edit', 'Branch'].map((label) => ({
      value: label,
      label,
      icon: <CopyIcon />,
      inRow: label !== 'Branch',
    }));
    await render(<Conversation entries={entries} actions={() => actions} />, { wrapper: Box });
    const seen = new Set<boolean>();
    for (const width of [1100, 900, 800, 760, 700]) {
      await page.viewport(width, 700);
      await userEvent.hover(document.querySelector('.nd-talk-card') ?? document.body);
      const inBar = (): Element[] => [...byId('asks').querySelectorAll('.nd-row-tools > button')];
      await expect.poll(() => inBar().length).toBe(3);
      const buttons = inBar();
      const tops = new Set(buttons.map((one) => Math.round(one.getBoundingClientRect().top)));
      expect(tops.size, `${String(width)} px`).toBe(1);
      const note = document.querySelector('.nd-row-tools-note');
      const words = document.createRange();
      words.selectNodeContents(note ?? document.body);
      const [inner, outer] = [words.getBoundingClientRect(), note?.getBoundingClientRect() ?? new DOMRect()];
      const isSeen = inner.top < outer.bottom;
      seen.add(isSeen);
      // All of it or nothing
      if (isSeen) {
        expect(inner.left).toBeGreaterThanOrEqual(outer.left);
        expect(inner.right).toBeLessThanOrEqual(buttons[0]?.getBoundingClientRect().left ?? 0);
      }
      expect(buttons.at(-1)?.getAttribute('title')).toMatch(/^More actions\n.*2026/);
      await userEvent.hover(document.body, { position: { x: 2, y: 2 } });
    }
    // Both happened.
    expect(seen.size).toBe(2);
  });
});

test('a file can be a link, and a press is still an action', async () => {
  const onAction = vi.fn();
  const files = [{ id: 'f', name: 'report.pdf', href: '#report' }];
  const entries: Entry[] = [{ kind: 'user', id: 'asks', text: 'Read it', files }];
  const screen = await render(<Conversation entries={entries} onAction={onAction} />, { wrapper: Box });
  const link = page.getByRole('link', { name: 'report.pdf' });
  expect(link.element().getAttribute('href')).toBe('#report');
  const goes = vi.fn();
  const hear = (event: MouseEvent): void => {
    goes(!event.defaultPrevented);
    event.preventDefault();
  };
  window.addEventListener('click', hear);
  onTestFinished(() => window.removeEventListener('click', hear));
  await link.click();
  expect(onAction).toHaveBeenLastCalledWith('f', entries[0], { target: link.element() });
  expect(goes).toHaveBeenLastCalledWith(false);
  // A new tab
  link.element().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
  expect(onAction).toHaveBeenCalledTimes(1);
  expect(goes).toHaveBeenLastCalledWith(true);
  await screen.rerender(<Conversation entries={entries} />);
  await link.click();
  expect(goes).toHaveBeenLastCalledWith(true);
});

describe('lines and messages', () => {
  test('a line counts down without a new list, and a screen reader hears it one time', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    onTestFinished(() => void vi.useRealTimers());
    const now = Date.now();
    const line: Entry = {
      kind: 'line',
      id: 'retry',
      text: 'Too many requests. Again in {time} (1 of 3).',
      until: now + 125_000,
      alert: true,
      tone: 'warning',
    };
    const screen = await render(<Conversation entries={[step('one')]} says="alerts" />, { wrapper: Box });
    await screen.rerender(<Conversation entries={[step('one'), line]} says="alerts" />);
    expect(byId('retry').textContent).toBe('Too many requests. Again in 2m (1 of 3).');
    await vi.advanceTimersByTimeAsync(1000);
    expect(document.querySelector('[role=status], [aria-live]')?.textContent).toBe(
      'Too many requests. Again in … (1 of 3).',
    );
    await vi.advanceTimersByTimeAsync(70_000);
    expect(byId('retry').textContent).toMatch(/in 5[2-5]s/);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(byId('retry').textContent).toContain('in 0s');
    await screen.rerender(<Conversation entries={[{ ...line, opens: true }]} format={markdown} />);
    expect(byId('retry').textContent).toBe('Too many requests. Again in 0s (1 of 3).');
    // Only what the page shows has its spaces: a part that is a box of its own loses them.
    expect(byId('retry').innerText).toBe('Too many requests. Again in 0s (1 of 3).');
  });

  test('a screen reader hears that a turn failed, but not of an old one, and not if only alerts are said', async () => {
    const screen = await render(<Conversation entries={turnWith('running')} />, { wrapper: Box });
    await screen.rerender(<Conversation entries={turnWith('failed')} />);
    await expect.poll(said).toBe('Failed · The provider is not there');
    await expect.poll(said, { timeout: 4000 }).toBe('');
    await screen.rerender(<Conversation entries={turnWith('running')} says="alerts" />);
    await screen.rerender(<Conversation entries={turnWith('failed')} says="alerts" />);
    await new Promise((done) => void setTimeout(done, 300));
    expect(said()).toBe('');
  });

  test('a screen reader hears an answer that comes complete, one time, and no entry of the history', async () => {
    const ask: Entry = { kind: 'user', id: 'ask', text: 'Why?' };
    const older = { state: 'more', onLoad: vi.fn() } as const;
    const screen = await render(<Conversation entries={[ask, turn('running')]} older={older} />, {
      wrapper: Box,
    });
    const show = (entries: Entry[], more?: object): PromiseLike<void> =>
      screen.rerender(<Conversation entries={entries} older={older} {...more} />);
    const now = [ask, answer('one'), turn('done')];
    await show(now);
    await expect.poll(said).toBe('The words of one');
    await expect.poll(said, { timeout: 4000 }).toBe('');
    // A page of the history, before it and after it, and the same answer again
    await show([answer('old'), ...now]);
    await show([answer('old'), ...now], { newer: older });
    await show([answer('old'), ...now, answer('later')]);
    await new Promise((done) => void setTimeout(done, 300));
    expect(said()).toBe('');
    await show([answer('old'), ...now, answer('later')], {
      older: { ...older, state: 'failed', error: 'No server' },
    });
    await expect.poll(said).toBe('No server');
  });

  test('a message has the name of the assistant only with something of the assistant in it', async () => {
    const news: Entry[] = [
      { kind: 'line', id: 'line', text: 'The connection was away' },
      { kind: 'own', id: 'own' },
    ];
    const screen = await render(<Conversation entries={news} own={() => <p>A card</p>} />, { wrapper: Box });
    await expect.element(page.getByText('A card')).toBeVisible();
    expect(document.querySelector('[aria-label="Message of the assistant"]')).toBeNull();
    await screen.rerender(<Conversation entries={[...news, step('one')]} own={() => <p>A card</p>} />);
    await expect.element(page.getByRole('article', { name: 'Message of the assistant' })).toBeVisible();
  });

  test('an answer to a question has its name for a screen reader, and the clock of a step has the date', async () => {
    const since = new Date(2026, 4, 3, 14, 5, 9);
    const entries: Entry[] = [
      { kind: 'asked', id: 'asked', question: 'Which one?', answer: 'The new one' },
      step('clock', { since, clock: true }),
      step('today', { since: new Date().setHours(1, 5, 9), clock: true }),
    ];
    await render(<Conversation entries={entries} />, { wrapper: Box });
    expect(byId('asked').textContent).toContain('Which one? Answer: The new one');
    expect(byId('clock').querySelector('time')?.title).toContain('2026');
    expect(byId('clock').querySelector('time')?.title).toMatch(/:05:09/);
    // All words start at the same place, also after a short time. Only a different day needs more room.
    expect(byId('today').querySelector('time')?.offsetWidth).toBe(68);
  });

  test('a question after the steps of a turn is not a part of the turn', async () => {
    const entries: Entry[] = [
      { kind: 'turn', id: 'turn', text: 'Done', open: true, steps: [step('one')] },
      { kind: 'asked', id: 'asked', question: 'Which one?', answer: 'The new one' },
      step('two'),
    ];
    await render(<Conversation entries={entries} />, { wrapper: Box });
    const [one, asked, two] = ['one', 'asked', 'two'].map((id) => byId(id).closest('.nd-talk-steps'));
    expect(one).not.toBeNull();
    expect(asked).not.toBe(one);
    expect(asked).toBe(two);
  });

  test('a message with a pasted log shows its start, and all of it after a press', async () => {
    const log = Array.from({ length: 3000 }, (_, at) => `line ${String(at)} of the log`).join('\n');
    const files = [{ id: 'f', name: 'log.pdf', detail: 'Too large to read', tone: 'warning' as const }];
    await render(<Conversation entries={[{ kind: 'user', id: 'paste', text: log, files }]} filesAt="end" />, {
      wrapper: Box,
    });
    const message = byId('paste');
    expect(message.textContent).toContain('line 19 of the log');
    expect(message.textContent).not.toContain('line 20 of the log');
    const words = message.querySelector('.nd-prose');
    const file = message.querySelector('.nd-talk-files');
    if (!words || !file) throw new Error('No words or no file');
    expect(words.compareDocumentPosition(file)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    await page.getByRole('button', { name: 'Show all' }).click();
    expect(message.textContent).toContain('line 2999 of the log');
    await expect.element(page.getByRole('button', { name: 'Show less' })).toBeInTheDocument();
  });
});

const drawn = (): number => document.querySelectorAll('.nd-talk-user').length;
const topOf = (id: string): number => byId(id).getBoundingClientRect().top;

test('a print has all entries, and after it the reader is where they were', async () => {
  const many: Entry[] = Array.from({ length: 300 }, (_, at) => ({
    kind: 'user',
    id: `m${String(at)}`,
    text: `Message ${String(at)}`,
  }));
  const control = createRef<ConversationControl>();
  await render(<Conversation entries={many} control={control} />, { wrapper: Box });
  for (const id of ['m299', 'm120']) {
    if (id === 'm120') {
      control.current?.goTo(id);
      await expect.poll(() => has(id)).toBe(true);
      await new Promise((done) => void setTimeout(done, 400));
    }
    const [before, count] = [topOf(id), drawn()];
    expect(count).toBeLessThan(150);
    window.dispatchEvent(new Event('beforeprint'));
    expect(drawn()).toBe(300);
    window.dispatchEvent(new Event('afterprint'));
    expect(Math.abs(topOf(id) - before)).toBeLessThanOrEqual(1);
    await expect.poll(drawn).toBeLessThan(150);
    expect(Math.abs(topOf(id) - before)).toBeLessThanOrEqual(1);
  }
});
