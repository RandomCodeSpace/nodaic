import { CopyIcon } from '@nodaic/ui';
import { createRef, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { markdown, markdownWith } from '../src/markdown.ts';
import { Conversation, type ConversationControl } from '../src/components/talk.tsx';
import type { Entry } from '../src/components/talk-entries.ts';
import { countOf, seenText } from '../src/components/talk-marks.ts';
import { saidOf, type Voice } from '../src/components/talk-said.ts';
import { wordsOf } from '../src/components/talk-words.ts';
import { chatEnglish } from '../src/components/words.tsx';
import './talk.css';
import { setLook } from './setup.ts';

const Box = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="talk-box">{children}</div>
);
const byId = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-id="${id}"]`);
  if (!found) throw new Error(`No entry ${id}`);
  return found;
};
const log = Array.from({ length: 900 }, (_, at) => `11:${String(at)} worker ${String(at)} is ready`).join(
  '\n',
);
const picture = 'data:image/gif;base64,R0lGODlhAQABAAAAACw=';

const answer = `# A title with \`code\`

Two **bold** words, a [link](https://example.com), and *more*.
The next line.

- one
- two with \`code\`
  - deeper

1. **First.** Do it
2. **Second.** Do it too

| Name | Time |
| --- | --- |
| one | 12 s |

> A quote with words

- [x] ready
- [ ] open`;

const entries: Entry[] = [
  {
    kind: 'user',
    id: 'files',
    text: 'Look at **these**.\n\nAnd at this.',
    note: 'Not delivered',
    fix: { value: 'again', label: 'Send again' },
    files: [
      {
        id: 'f1',
        name: 'a_name_of_a_file_that_is_so_long_that_it_has_no_room_2026-12-31.txt',
        detail: '1 kB',
      },
      { id: 'f2', name: 'picture.png', picture, width: 40, height: 40 },
      { id: 'f3', name: 'short.md' },
    ],
  },
  { kind: 'answer', id: 'answer', text: answer },
  {
    kind: 'incoming',
    id: 'incoming',
    sender: { name: 'Link check', opens: true },
    text: 'One is **broken**.\n\nThe others are not.',
    time: Date.now(),
    detail: 'waits',
  },
  { kind: 'line', id: 'plain', text: 'You denied `rm -rf build`' },
  { kind: 'line', id: 'counts', text: 'Again in {time} (1 of 3)', until: Date.now() + 90_000 },
  { kind: 'line', id: 'unknown', text: 'Again in {time} (1 of 3)' },
  { kind: 'asked', id: 'asked', question: 'May I run `npm ci`?', answer: 'Yes, **once**', by: 'Survey' },
  { kind: 'asked', id: 'asked opens', question: 'Which one?', answer: 'The new one', opens: true },
  {
    kind: 'turn',
    id: 'turn',
    text: 'Two tokens changed',
    took: 61_000,
    open: true,
    parts: [
      { id: 'files', text: '3 files', added: 1256, removed: 17, opens: true },
      { id: 'tests', text: '214 passed' },
    ],
    steps: [
      { kind: 'step', id: 's1', action: 'Read', subject: 'src/a/theme.css', file: true, took: 400 },
      { kind: 'step', id: 's2', action: 'Read', subject: 'src/b/page.css', file: true, opens: true },
      {
        kind: 'step',
        id: 's3',
        action: 'Edited',
        subject: 'c.ts',
        file: true,
        subjectOpens: true,
        result: '2 parts',
        added: 1204,
        removed: 2,
      },
      {
        kind: 'step',
        id: 's4',
        action: 'Ran',
        subject: 'npm test',
        code: true,
        state: 'failed',
        opens: true,
      },
      {
        kind: 'step',
        id: 's5',
        action: 'Ran',
        subject: 'npm lint',
        state: 'failed',
        result: '14 passed',
        failed: '1 failed',
        opens: true,
      },
      { kind: 'step', id: 's5b', action: 'Edited', subject: 'd.ts', removed: 3 },
      { kind: 'step', id: 's6', action: 'Thought', state: 'stopped', clock: true, since: Date.now() },
      { kind: 'step', id: 's7', action: 'Runs', subject: 'a build', state: 'running', since: Date.now() },
      { kind: 'line', id: 's8', text: 'A quiet line', opens: true },
      { kind: 'turn', id: 's9', took: 1000, opens: true },
    ],
  },
  { kind: 'turn', id: 'only steps', steps: [{ kind: 'step', id: 'x', action: 'Read' }] },
  { kind: 'turn', id: 'stopped', state: 'stopped', took: Number.NaN, text: 'by you' },
  { kind: 'user', id: 'long', text: log },
];

const userFormat = markdownWith({ lineBreaks: true });
const voice: Voice = {
  words: chatEnglish,
  count: (count) => count.toLocaleString('en'),
  format: markdown,
  userFormat,
  filesAt: 'start',
};
const all = (list: readonly Entry[]): Entry[] =>
  list.flatMap((entry) => [entry, ...('steps' in entry && entry.steps ? all(entry.steps) : [])]);
const isOpen = (id: string): string | null | undefined =>
  document.querySelector(`[data-id="${id}"] [aria-expanded]`)?.getAttribute('aria-expanded');
const actions = (): [{ value: string; label: string; icon: ReactElement }] => [
  { value: 'copy', label: 'Copy', icon: <CopyIcon /> },
];
const hits = (name: string): number => {
  const mark = CSS.highlights.get(name);
  return mark ? mark.size : 0;
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 2400);
});

describe('the words of an entry', () => {
  test('are the same in the data and in the page', async () => {
    await render(
      <Conversation entries={entries} format={markdown} userFormat={userFormat} actions={() => []} />,
      {
        wrapper: Box,
      },
    );
    await expect.poll(() => document.querySelector('[data-id="long"]')).not.toBeNull();
    let count = 0;
    for (const entry of all(entries)) {
      if (entry.kind === 'answer' || entry.id === 'x') continue;
      expect(seenText(byId(entry.id)).text.trim(), entry.id).toBe(saidOf(entry, false, voice).trim());
      count += 1;
    }
    expect(count).toBe(21);
    const { blocks } = wordsOf(markdown, answer).cut;
    const drawn = [...document.querySelectorAll('.nd-talk-words > *')];
    expect(drawn).toHaveLength(blocks.length);
    for (const [at, block] of blocks.entries())
      for (const word of [
        'one',
        'two',
        'code',
        'words',
        'ready',
        '12',
        'open',
        'do it',
        'second. do',
        'more. the',
        's',
      ])
        expect(countOf(seenText(drawn[at] ?? document.body).text, word), `${block.text}: ${word}`).toBe(
          countOf(markdown.words(block), word),
        );
  });

  test('the search opens a long message for a hit below its start, and closes it at the end if it is not in view', async () => {
    const write = vi.fn();
    const control = createRef<ConversationControl>();
    const talk: Entry[] = [
      { kind: 'user', id: 'long', text: log },
      {
        kind: 'turn',
        id: 'one',
        steps: [{ kind: 'step', id: 'one s', action: 'Read', subject: 'worker 899' }],
      },
      {
        kind: 'turn',
        id: 'two',
        steps: [{ kind: 'step', id: 'two s', action: 'Read', subject: 'worker 899' }],
      },
    ];
    await page.viewport(1000, 700);
    const memory = { name: 'search', read: () => undefined, write };
    await render(<Conversation entries={talk} control={control} memory={memory} />, { wrapper: Box });
    expect(control.current?.find('undefined')).toEqual({ count: 0, at: 0 });
    expect(control.current?.find('worker 899').count).toBe(3);
    for (let at = 0; at < 3; at += 1) {
      control.current?.findNext(1);
      await expect.poll(() => hits('nd-found-current')).toBe(1);
    }
    while (control.current?.findNext(1).at !== 3);
    expect(write).not.toHaveBeenCalled();
    expect(isOpen('two')).toBe('true');
    control.current?.find('');
    // The person looks at the last one, so it stays.
    await expect.poll(() => isOpen('one')).toBe('false');
    expect(isOpen('two')).toBe('true');
    expect(write).toHaveBeenCalledExactlyOnceWith({ two: true });
    control.current?.goTo('long', { to: 'start' });
    await expect.poll(() => isOpen('long')).toBe('false');
  });

  test('a long message that the page does not have completely has a button for the rest when it is open', async () => {
    const onAction = vi.fn();
    await page.viewport(1000, 700);
    const entry: Entry = { kind: 'user', id: 'long', text: 'some words '.repeat(800), shortened: true };
    await render(<Conversation entries={[entry]} onAction={onAction} />, { wrapper: Box });
    const whole = page.getByRole('button', { name: 'Show all' });
    await whole.click();
    expect(onAction).not.toHaveBeenCalled();
    const less = page.getByRole('button', { name: 'Show less' });
    await expect.element(less).toBeVisible();
    // The two buttons are not one text.
    const space = whole.element().getBoundingClientRect().left - less.element().getBoundingClientRect().right;
    expect(space).toBeGreaterThanOrEqual(8);
    await whole.click();
    expect(onAction).toHaveBeenCalledExactlyOnceWith('showAll', entry, expect.anything());
  });

  test('a copy of all has the steps of an open turn, the names of files, and who asked', async () => {
    await page.viewport(1000, 700);
    const talk: Entry[] = [
      { kind: 'user', id: 'u', text: 'Look', files: [{ id: 'f', name: 'a.txt', detail: '1 kB' }] },
      { kind: 'asked', id: 'q', question: 'May I?', answer: 'Yes', by: 'Survey' },
      {
        kind: 'turn',
        id: 't',
        text: 'Ready',
        open: true,
        steps: [
          { kind: 'step', id: 's', action: 'Ran', subject: 'npm test', result: 'Exit 1' },
          {
            kind: 'step',
            id: 'closed',
            action: 'Ran',
            steps: [{ kind: 'step', id: 'in', action: 'Hidden' }],
          },
        ],
      },
    ];
    await render(<Conversation entries={talk} />, { wrapper: Box });
    document.querySelector<HTMLElement>('.nd-conversation-view')?.focus();
    await userEvent.keyboard('{Control>}a{/Control}');
    let copied = '';
    document.addEventListener(
      'copy',
      ({ clipboardData }) => {
        copied = clipboardData?.getData('text/plain') ?? '';
      },
      { once: true },
    );
    await userEvent.keyboard('{Control>}c{/Control}');
    expect(copied).toBe('a.txt\nLook\n\nSurvey May I? Yes\n\nReady\n  Ran npm test Exit 1\n  Ran');
  });
});

describe('the names and the control', () => {
  test('an action of the application can have the name of an action of the list', async () => {
    const values: string[] = [];
    const talk: Entry[] = [
      {
        kind: 'user',
        id: 'u',
        text: 'Look',
        files: [{ id: 'open', name: 'a.txt' }],
        fix: { value: 'older', label: 'Fix' },
      },
      {
        kind: 'turn',
        id: 't',
        text: 'Ready',
        parts: [{ id: 'close', text: 'Part', opens: true }],
        opens: true,
      },
    ];
    await render(<Conversation entries={talk} onAction={(action) => values.push(action)} />, {
      wrapper: Box,
    });
    for (const name of ['a.txt', 'Fix', 'Part']) await page.getByRole('button', { name }).click();
    expect(values).toEqual(['open', 'older', 'close']);
  });

  test('opens two entries at once, and never closes one without a wish', async () => {
    const control = createRef<ConversationControl>();
    const onOpenChange = vi.fn();
    const talk: Entry[] = ['a', 'b'].map((id) => ({
      kind: 'turn',
      id,
      steps: [{ kind: 'step', id: `${id} s`, action: 'Read' }],
    }));
    await render(<Conversation entries={talk} control={control} onOpenChange={onOpenChange} />, {
      wrapper: Box,
    });
    control.current?.open('a');
    control.current?.open('b');
    control.current?.open('a');
    await expect.poll(() => document.querySelectorAll('.nd-talk-step').length).toBe(2);
    expect(onOpenChange).toHaveBeenCalledTimes(2);
    control.current?.open('a', false);
    await expect.poll(() => document.querySelectorAll('.nd-talk-step').length).toBe(1);
  });

  test('the menu closes when its entry goes away, and the focus stays in the list', async () => {
    const talk: Entry[] = [
      { kind: 'user', id: 'a', text: 'One' },
      { kind: 'user', id: 'b', text: 'Two' },
    ];
    const screen = await render(<Conversation entries={talk} actions={actions} />, { wrapper: Box });
    await page.getByText('Two').click({ button: 'right' });
    await expect.element(page.getByRole('menu')).toBeVisible();
    await screen.rerender(<Conversation entries={talk.slice(0, 1)} actions={actions} />);
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
    await expect.poll(() => document.activeElement?.className).toContain('nd-conversation-view');
  });
});

const runs = (seconds: number): Entry[] => [
  {
    kind: 'turn',
    id: `t${String(seconds)}`,
    state: 'running',
    since: Date.now() - seconds * 1000,
    parts: [{ id: 'files', text: '3 files' }],
  },
];

test('nothing after the time of a turn moves when this time gets longer', async () => {
  // A slow computer needs more than a second for the test.
  vi.useFakeTimers({ toFake: ['Date'] });
  onTestFinished(() => void vi.useRealTimers());
  const places = new Set<number>();
  const texts = new Set<string>();
  const screen = await render(<Conversation entries={runs(4)} />);
  for (const seconds of [4, 15, 9 * 60, 59 * 60, 2 * 3600]) {
    await screen.rerender(<Conversation entries={runs(seconds)} />);
    await expect.poll(() => document.querySelector(`[data-id="t${String(seconds)}"] time`)).not.toBeNull();
    texts.add(document.querySelector('.nd-talk-turn time')?.textContent ?? '');
    places.add(document.querySelector('.nd-talk-part')?.getBoundingClientRect().left ?? -1);
  }
  expect([...texts]).toEqual(['4s', '15s', '9m', '59m', '2h']);
  expect(places.size).toBe(1);
  // The words come first, and then their time.
  const [words, time] = ['.nd-talk-said', '.nd-talk-turn time'].map((one) => document.querySelector(one));
  expect(time?.getBoundingClientRect().left).toBeGreaterThan(
    words?.getBoundingClientRect().right ?? Infinity,
  );
});
