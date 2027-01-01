import type { ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { drawn, finger, small } from '../../ui/tests/finger.ts';
import { CopyIcon, IconButton, ProseImage, type ItemAction } from '@nodaic/ui';
import { FileCard, Message, TurnLine } from '../src/index.ts';
import { Conversation } from '../src/components/talk.tsx';
import type { Entry } from '../src/components/talk-entries.ts';
import { markdown } from '../src/markdown.ts';
import { parts } from './parts.tsx';
import './talk.css';
import './setup.ts';

const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="320" height="240"/>')}`;

const open = (): void => undefined;
/** How far the area for a finger goes over a side. */
const more = (size: number): number => Math.max(0, (44 - size) / 2);

/** Where the first button is: from the start of its row, and from the end of the words. */
const edge = (): number[] => {
  const row = document.querySelector('.nd-turn-row')?.getBoundingClientRect().left ?? 0;
  const words = document.querySelector('.nd-turn-text')?.getBoundingClientRect().right;
  const button = document.querySelector('button')?.getBoundingClientRect().left ?? 0;
  return [Math.round(button - row), Math.round(button - (words ?? row))];
};

/** Where the words of the line of a turn start */
const wordsOf = (id: string): number | undefined => {
  const range = document.createRange();
  range.selectNodeContents(document.querySelector(`[data-id="${id}"] > .nd-talk-open`) ?? document.body);
  return range.getBoundingClientRect().left;
};

const actions = (): ItemAction[] => [{ value: 'copy', label: 'Copy' }];

/** Where the words of each line end, without the area after them */
const ends = (): number[] =>
  ['short', 'tiny', 'long', 'steps', 'files', 'asides', 'runs'].map((id) => {
    const line = document.querySelector<HTMLElement>(`[data-id="${id}"]`);
    const last = line?.querySelector('.nd-talk-open ~ .nd-talk-part:last-of-type') ?? line?.firstElementChild;
    const room = last ? parseFloat(getComputedStyle(last).paddingInlineEnd) : 0;
    return (last?.getBoundingClientRect().right ?? 0) - room - (line?.getBoundingClientRect().left ?? 0);
  });

describe.runIf(server.browser === 'chromium')('with a finger', () => {
  beforeAll(async () => {
    await page.viewport(390, 800);
    await finger(true);
  });
  afterAll(async () => {
    await finger(false);
    await page.viewport(1024, 768);
  });

  test.each(Object.entries(parts) as [string, ReactElement][])('%s has areas of 44 px', async (_, part) => {
    await render(part);
    await drawn();
    // The number of a source stands in a sentence.
    expect(small('.nd-source-mark')).toEqual([]);
  });

  test.each(['card', 'line', 'compact'] as const)('a file of the variant %s has 44 px', async (variant) => {
    await render(<FileCard name="report.pdf" variant={variant} href="/files/report.pdf" />);
    expect(small()).toEqual([]);
  });

  describe('the line of a turn', () => {
    const step = { kind: 'step', id: 'step', action: 'Read', subject: 'a.go' } as const;
    const turn = (id: string, rest: Partial<Extract<Entry, { kind: 'turn' }>>): Entry => ({
      kind: 'turn',
      id,
      steps: [step],
      ...rest,
    });
    const turns: Entry[] = [
      turn('short', { took: 400 }),
      turn('tiny', { took: 2000 }),
      turn('long', { took: 75_000 }),
      turn('steps', { text: 'Steps' }),
      turn('files', { took: 400, parts: [{ id: 'f', text: '1 file', opens: true }] }),
      turn('asides', {
        took: 2000,
        parts: [
          { id: 'f', text: '3 files', added: 5, removed: 1 },
          { id: 'a', text: '1 aside', opens: true },
        ],
      }),
      turn('runs', { state: 'running', text: 'Works' }),
    ];
    const entries = turns.flatMap((one, at): Entry[] => [
      { kind: 'answer', id: `words${String(at)}`, text: 'I looked at it.' },
      one,
    ]);

    test.each([false, true])('has areas of 44 px, also for a short time, with actions: %s', async (has) => {
      const screen = await render(
        <div className="talk-box">
          <Conversation entries={entries} format={markdown} {...(has && { actions })} />
        </div>,
      );
      await drawn(4);
      expect(small()).toEqual([]);
      // The words start where the ones of the answer do.
      expect(wordsOf('short')).toBeCloseTo(wordsOf('steps') ?? 0, 0);
      const answer = screen.getByText('I looked at it.').first().element().getBoundingClientRect().left;
      expect(wordsOf('short')).toBeCloseTo(answer, 0);
    });

    test('has the words in the place that they have for a mouse', async () => {
      const screen = await render(
        <div className="talk-box">
          <Conversation entries={entries} format={markdown} />
        </div>,
      );
      await drawn(4);
      const withFinger = ends();
      await finger(false);
      await drawn(4);
      const withMouse = ends();
      await finger(true);
      for (const [at, end] of withFinger.entries())
        expect(end, String(at)).toBeCloseTo(withMouse[at] ?? 0, 0);
      expect(screen.container.scrollWidth).toBeLessThanOrEqual(screen.container.clientWidth);
    });
  });

  describe.each(['user', 'assistant'] as const)('low files in a message of the %s', (from) => {
    const low = (name: string): ReactElement => (
      <FileCard key={name} variant="line" name={name} size={1000} onOpen={open} />
    );
    const action = { label: 'Copy', icon: <CopyIcon />, onClick: open };
    test.each<[string, ReactElement[]]>([
      ['one', [low('a.md')]],
      ['five', ['a.md', 'b.md', 'c.md', 'd.md', 'e.md'].map(low)],
      [
        'a picture',
        [<ProseImage key="" size="small" src={picture} alt="Sales" width={320} height={240} />, low('a.md')],
      ],
      [
        'buttons and a long name',
        [
          <FileCard key="a" variant="line" name="a.md" action={action} onOpen={open} onRemove={open} />,
          low(`${'long-name-'.repeat(9)}.md`),
          <FileCard key="b" variant="line" name="b.md" error="Too large" onRemove={open} />,
        ],
      ],
    ])('are 32 px high, and no area for a finger lies on a different one: %s', async (_, files) => {
      await render(
        <Message from={from} attachments={files}>
          <p>Look at these files.</p>
        </Message>,
      );
      expect(small()).toEqual([]);
      const cards = [...document.querySelectorAll('.nd-file-card')].map((card) =>
        card.getBoundingClientRect(),
      );
      expect(cards.filter(({ height }) => height > 33).length).toBe(files.length === 3 ? 1 : 0);
      const areas = [
        ...document.querySelectorAll('.nd-file-card-name:is(button), .nd-button, .nd-prose-image'),
      ].map((part) => {
        const box = part.getBoundingClientRect();
        const isCard = part.matches('.nd-file-card-name');
        const card = isCard ? part.closest('.nd-file-card')?.getBoundingClientRect() : undefined;
        const { left, right, top, bottom } = card ?? box;
        const [x, y] = card ? [0, more(bottom - top)] : [more(right - left), more(bottom - top)];
        return { isCard, left: left - x, right: right + x, top: top - y, bottom: bottom + y };
      });
      // A button in a card takes its place from the name of the card, and only from there.
      const same = areas.filter(({ isCard }) => !isCard);
      const names = areas.filter(({ isCard }) => isCard);
      for (const group of [same, names])
        for (const [at, a] of group.entries())
          for (const b of group.slice(at + 1))
            expect(
              Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.1 &&
                Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.1,
            ).toBe(false);
      // The words below keep a press for themselves, for example to select them.
      const words = document.querySelector('p')?.getBoundingClientRect().top ?? 0;
      expect(Math.max(...areas.map(({ bottom }) => bottom))).toBeLessThanOrEqual(words + 0.1);
    });
  });

  test('the buttons of a turn stand directly after a line that does not fold, or at the edge without a line', async () => {
    const copy = <IconButton label="Copy">c</IconButton>;
    const screen = await render(<TurnLine time="7m" mainAction={copy} />);
    expect(edge()[1]).toBeLessThanOrEqual(8);
    await screen.rerender(<TurnLine mainAction={copy} />);
    expect(edge()).toEqual([0, 0]);
  });
});
