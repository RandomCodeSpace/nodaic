import './rooms.css';
import { useState, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Checkbox,
  CloseIcon,
  CopyIcon,
  Diff,
  DiffCount,
  DiffMeter,
  IconButton,
  Menu,
  MenuItem,
  MoreIcon,
  Translation,
  type DiffComment,
  type DiffDraft,
  type DiffHunk,
  type DiffHunkAction,
  type DiffLine,
  type DiffPosition,
  type DiffProps,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

/** A long hunk. Each third line is long, so the estimated heights are wrong. */
function long(count: number, first = 1): DiffHunk[] {
  const lines = Array.from({ length: count }, (_, index): DiffLine => {
    const name = `line ${String(first + index)} end`;
    return { kind: 'context', text: index % 3 === 0 ? `${name} ${'many words '.repeat(20)}` : name };
  });
  return [{ oldStart: first, newStart: first, title: 'main', lines }];
}

const small: DiffHunk[] = [
  {
    oldStart: 10,
    newStart: 10,
    title: 'create()',
    lines: [
      { kind: 'context', text: 'const session = {' },
      { kind: 'removed', text: "\tstore: 'memory'," },
      { kind: 'added', text: "\tstore: 'database'," },
      { kind: 'added', text: '\tsecure: true,' },
      { kind: 'context', text: '};' },
    ],
  },
  { oldStart: 40, newStart: 41, lines: [{ kind: 'removed', text: 'end();' }, { kind: 'no-newline' }] },
];

type Own = Partial<{
  hunks: readonly DiffHunk[];
  box: boolean;
  start: readonly DiffDraft[];
  comments: readonly DiffComment[];
  position: DiffPosition;
  onPosition: (position: DiffPosition) => void;
  onDrafts: (drafts: readonly DiffDraft[]) => void;
  hunkActions: (hunk: DiffHunk, add: (drafts: readonly DiffDraft[]) => void) => readonly DiffHunkAction[];
}>;

const nothing: readonly never[] = [];

/** An application that keeps the comments and the drafts. */
function File({
  hunks = small,
  box = false,
  start = nothing,
  comments: first = nothing,
  position,
  onPosition,
  onDrafts,
  hunkActions,
}: Own): ReactElement {
  const [drafts, setDrafts] = useState(start);
  const [comments, setComments] = useState(first);
  const own = {
    path: 'src/session.ts',
    hunks,
    ...(hunkActions && {
      hunkActions: (hunk: DiffHunk) => hunkActions(hunk, (more) => setDrafts([...drafts, ...more])),
    }),
    comments,
    drafts,
    onDraftsChange: (next: readonly DiffDraft[]): void => {
      setDrafts(next);
      onDrafts?.(next);
    },
    onCommentAdd: (draft: DiffDraft): void => {
      setComments([...comments, { ...draft, id: `${draft.side} ${String(draft.line)}` }]);
      setDrafts(drafts.filter((other) => other !== draft));
    },
    onCommentRemove: ({ id }: DiffComment): void =>
      setComments(comments.filter((comment) => comment.id !== id)),
  };
  return box ? (
    <Diff
      {...own}
      scroll="box"
      className="test-box"
      defaultPosition={position}
      {...(onPosition && { onPositionChange: onPosition })}
    />
  ) : (
    <Diff {...own} />
  );
}

const view = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('.nd-diff-view');
  if (!element) throw new Error('No lines');
  return element;
};
const slices = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-diff-slice')];
const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-diff-line')];
const rowOf = (text: string): HTMLElement | undefined =>
  rows().find((row) => row.querySelector('.nd-diff-code')?.textContent.startsWith(text));
const topOf = (text: string): number => rowOf(text)?.getBoundingClientRect().top ?? Number.NaN;
const frames = async (count = 6): Promise<void> => {
  for (let at = 0; at < count; at++) await new Promise((done) => requestAnimationFrame(done));
};
/** The letter at a place of the screen. Each browser has one of the two functions. */
function letterAt(x: number, y: number): [Node, number] {
  if ('caretPositionFromPoint' in document) {
    const found = document.caretPositionFromPoint(x, y);
    if (found) return [found.offsetNode, found.offset];
  }
  const range = document.caretRangeFromPoint(x, y);
  if (!range) throw new Error('No text there');
  return [range.startContainer, range.startOffset];
}
const tap = (element: Element | null | undefined, pointerType: string): void => {
  element?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType }));
  element?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
};
const nameOf = (row: HTMLElement | undefined): string =>
  row?.querySelector('.nd-diff-code')?.textContent.split(' end')[0] ?? '';
const comment = (name: string) => page.getByRole('button', { name, exact: true });
const box = (name: string) => page.getByRole('textbox', { name, exact: true });

const tagOf = (): Element | null => document.querySelector('.nd-diff-head .nd-tag');

const shownOf = (kind: string): string[] =>
  rows().map((row) => getComputedStyle(row.querySelector(`.nd-diff-${kind}`) ?? row).visibility);

const styleOfDiff = (): CSSStyleDeclaration =>
  getComputedStyle(document.querySelector('.nd-diff-card') ?? document.body);

beforeEach(async () => {
  await page.viewport(1000, 700);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
  document.getSelection()?.removeAllRanges();
  window.dispatchEvent(new Event('focus'));
  scrollTo(0, 0);
});

describe('the lines', () => {
  test('have two numbers, a sign and its word, and a bar for each hunk', async () => {
    const screen = await render(<Diff path="src/session.ts" hunks={small} />);
    await expect.element(screen.getByRole('region', { name: 'src/session.ts' })).toBeVisible();
    expect(
      rows().map((row) =>
        [...row.children].map((cell) => cell.getAttribute('data-nd-n') ?? cell.getAttribute('data-nd-word')),
      ),
    ).toEqual([
      ['10', '10', null, null],
      ['11', null, 'removed', null],
      [null, '11', 'added', null],
      [null, '12', 'added', null],
      ['12', '13', null, null],
      ['40', null, 'removed', null],
    ]);
    const bars = [...document.querySelectorAll('.nd-diff-bar')].map((bar) => bar.textContent);
    expect(bars).toEqual(['9 unchanged lines · create()', '27 unchanged lines']);
    await expect.element(screen.getByText('No line end at the end of the file')).toBeVisible();
    await expect.element(screen.getByText('2 added, 2 removed')).toBeInTheDocument();
    expect(screen.getByRole('columnheader').all()).toHaveLength(4);
    expect(view().getAttribute('translate')).toBe('no');
    expect(document.querySelector('.nd-diff-view button')).toBeNull();
    const sign = rows()[1]?.querySelector('.nd-diff-sign');
    expect(sign && getComputedStyle(sign, '::before').content).toBe('"−"');
  });

  test('mark the words that changed with a stronger ground, and give each line the color of its kind', async () => {
    await render(<Diff path="a" hunks={small} />);
    const words = [...document.querySelectorAll('.nd-diff-word')];
    expect(words.map((word) => word.textContent)).toEqual(['memory', 'database']);
    for (const word of words) {
      const style = getComputedStyle(word);
      expect(style.backgroundColor).not.toBe(
        getComputedStyle(word.closest('.nd-diff-line') ?? word).backgroundColor,
      );
    }
    const colors = rows().map((row) => getComputedStyle(row.querySelector('.nd-diff-code') ?? row).color);
    // Lines without a change, removed lines and added lines
    expect([colors[0], colors[1], colors[2]]).toEqual([colors[4], colors[5], colors[3]]);
    expect(new Set(colors).size).toBe(3);
  });

  test.each([320, 900])('wrap with a hanging indent and never scroll to the side, %s px', async (width) => {
    await page.viewport(width, 700);
    const text = 'const value = '.repeat(12) + 'x'.repeat(200);
    const lines: DiffLine[] = [
      { kind: 'added', text },
      { kind: 'added', text: `\t${text}` },
    ];
    await render(<Diff path="a" hunks={[{ oldStart: 99_999, newStart: 99_999, lines }]} />);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    const [plain, tab] = [...document.querySelectorAll('.nd-diff-code')].map((code) => {
      const range = document.createRange();
      range.selectNodeContents(code);
      const boxes = [...range.getClientRects()].filter((rect) => rect.width > 0);
      return { first: boxes[0]?.left ?? 0, next: boxes.at(-1)?.left ?? 0, count: boxes.length };
    });
    if (!plain || !tab) throw new Error('No line');
    expect(plain.count).toBeGreaterThan(2);
    expect(plain.next).toBeGreaterThan(plain.first + 10);
    const number = rows()[0]?.querySelector('.nd-diff-new');
    expect(number?.scrollWidth).toBeLessThanOrEqual((number?.clientWidth ?? 0) + 1);
  });

  test('a file with a value from JavaScript that does not exist is an empty one', async () => {
    const wrong = { path: 'a', hunks: undefined, state: 'wrong', status: 'wrong' };
    // @ts-expect-error -- the types do not permit this
    const screen = await render(<Diff {...wrong} />);
    await expect.element(screen.getByRole('region', { name: 'a' })).toBeVisible();
  });
});

const boxOf = (name: string): DOMRect =>
  document.querySelector(`.nd-diff-${name}`)?.getBoundingClientRect() ?? new DOMRect();
const middleOf = (name: string): number => boxOf(name).top + boxOf(name).height / 2;

describe('the head', () => {
  const path = 'packages/server/src/components/session-store-of-the-user.test.tsx';
  const Head = ({ wide = false, oldPath = '', low = false }): ReactElement => {
    const file = { path, oldPath, status: 'renamed' as const, hunks: small, added: 120, removed: 34 };
    const aside = (
      <>
        <Checkbox aria-label="Read" />
        <IconButton size="small" label="Copy">
          <CopyIcon />
        </IconButton>
        <IconButton size="small" label="Close">
          <CloseIcon />
        </IconButton>
        {wide ? <span>And a long text beside them</span> : null}
      </>
    );
    return low ? <Diff {...file} size="small" aside={aside} /> : <Diff {...file} aside={aside} />;
  };
  test.each(['paper', 'transit'])('is one line on a phone, and the path gives way: %s', async (look) => {
    setLook(look, 'light');
    await page.viewport(390, 700);
    const screen = await render(<Head low />);
    for (const oldPath of ['', 'packages/server/src/old-name.ts']) {
      await screen.rerender(<Head low oldPath={oldPath} />);
      expect(middleOf('aside')).toBeCloseTo(middleOf('count'), -1);
      expect(boxOf('head').right - boxOf('aside').right).toBeLessThan(14);
      expect(boxOf('count').right).toBeLessThanOrEqual(boxOf('aside').left);
      // The ending of the name stays.
      const end = document.querySelector('.nd-cut-name-end')?.getBoundingClientRect() ?? new DOMRect();
      expect(boxOf('count').left).toBeGreaterThanOrEqual(end.right + 7);
      expect(boxOf('path').width).toBeGreaterThan(80);
    }
    // Only the new name shows, but a screen reader hears both.
    expect(boxOf('to').width).toBeLessThanOrEqual(1);
    expect(document.querySelector('.nd-diff-path')?.textContent).toContain('old-name.tspackages');
    await page.viewport(1000, 700);
    expect(boxOf('from').width).toBeGreaterThan(100);
    await expect.element(screen.getByRole('region', { name: path })).toBeInTheDocument();
    await expectNoFaults();
  });

  test.each([
    ['assets/theme.css', 366, 1],
    ['packages/server/src/components/theme.css', 366, 1],
    ['packages/server/src/components/theme.css', 1200, 1],
    ['packages/server/src/session-store-user.css', 366, 2],
    ['packages/server/src/session-store-of-the-user.test.tsx', 366, 2],
  ])('is one line while the name has room: %s, %s px', async (name, width, lines) => {
    await page.viewport(width, 700);
    const aside = (
      <>
        <Checkbox>Read</Checkbox>
        <IconButton size="small" label="Copy">
          <CopyIcon />
        </IconButton>
        <IconButton size="small" label="Close">
          <CloseIcon />
        </IconButton>
      </>
    );
    for (const dir of ['ltr', 'rtl']) {
      document.documentElement.dir = dir;
      const screen = await render(
        <div className="test-page">
          <Diff path={name} hunks={small} aside={aside} />
        </div>,
      );
      expect(middleOf('count')).toBeCloseTo(middleOf('path'), -1);
      if (lines === 1) expect(middleOf('aside')).toBeCloseTo(middleOf('count'), -1);
      else expect(boxOf('aside').top).toBeGreaterThanOrEqual(boxOf('count').bottom - 1);
      // The name is complete. Only the folder gives way.
      for (const part of ['start', 'end']) {
        const shown = document.querySelector<HTMLElement>(`.nd-cut-name-${part}`);
        if (!shown) continue;
        expect(shown.scrollWidth).toBeLessThanOrEqual(shown.clientWidth + 1);
        const [own, all] = [shown.getBoundingClientRect(), boxOf('path')];
        expect(own.left).toBeGreaterThanOrEqual(all.left - 0.5);
        expect(own.right).toBeLessThanOrEqual(all.right + 0.5);
      }
      // One or two letters of a folder say nothing: it has room for more, or nobody sees it.
      const folder = document.querySelector('.nd-cut-name-folder')?.getBoundingClientRect();
      const isSeen = folder !== undefined && folder.top < boxOf('path').bottom - 1;
      expect(!isSeen || folder.width > 35).toBe(true);
      const { scrollWidth, clientWidth } = document.documentElement;
      expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
      await expectNoFaults();
      await screen.unmount();
    }
  });

  const deep = 'packages/server/src/components/session-store.ts';
  test.each(
    [340, 390, 600, 1000].flatMap((width) =>
      [
        { path: 'a.css' },
        { path: deep },
        { path: deep, oldPath: 'src/old.ts' },
        { path: deep, size: 'small' as const },
      ].map((file) => ({ width, file, name: `${file.path} ${file.oldPath ?? ''} ${file.size ?? ''}` })),
    ),
  )(
    'has its counts 8 px behind the name, and only `aside` at the end: $width px, $name',
    async ({ width, file }) => {
      await page.viewport(width, 700);
      const aside = (
        <>
          <Checkbox>Read</Checkbox>
          <IconButton size="small" label="Copy">
            <CopyIcon />
          </IconButton>
        </>
      );
      for (const more of [{}, { aside }]) {
        const screen = await render(<Diff {...file} hunks={small} added={1204} removed={35} {...more} />);
        const [count, all] = [boxOf('count'), boxOf('head')];
        expect(count.width).toBeGreaterThan(60);
        expect(count.right).toBeLessThanOrEqual(all.right + 0.5);
        const part = [
          ...document.querySelectorAll('.nd-diff-path .nd-cut-name-end, .nd-diff-path .nd-cut-name-start'),
        ].at(-1);
        if (part) {
          const name = part.getBoundingClientRect();
          // The letters of the code have a small space of their own.
          expect(count.left - name.right).toBeGreaterThanOrEqual(7);
          expect(count.left - name.right).toBeLessThanOrEqual(10);
          expect(name.left).toBeGreaterThanOrEqual(all.left - 0.5);
        }
        const last = document.querySelector('.nd-full-name-end')?.firstChild;
        if (last) {
          const text = document.createRange();
          text.selectNode(last);
          const { right, bottom } = text.getBoundingClientRect();
          // The counts are on the line of the new name.
          expect(Math.abs(bottom - count.bottom)).toBeLessThan(6);
          expect(count.left - right).toBeLessThanOrEqual(10);
        }
        if ('aside' in more) {
          expect(all.right - boxOf('aside').right).toBeCloseTo(0, 0);
          const isBelow = boxOf('aside').top >= count.bottom - 2;
          expect(isBelow || boxOf('aside').left >= count.right + 8).toBe(true);
        }
        await screen.unmount();
      }
    },
  );

  test.each(['paper', 'transit'])('has quiet words beside its controls: %s', async (look) => {
    setLook(look, 'light');
    const aside = <Checkbox>Read</Checkbox>;
    await render(<Diff path="a.ts" hunks={small} aside={aside} />);
    const words = document.querySelector('.nd-diff-aside .nd-choice-text');
    const name = document.querySelector('.nd-diff-path');
    if (!words || !name) throw new Error('No words');
    const colors = [words, name].map((part) => getComputedStyle(part).color);
    const probe = document.createElement('span');
    probe.style.color = 'var(--nd-dim)';
    document.body.append(probe);
    expect(colors[0]).toBe(getComputedStyle(probe).color);
    expect(colors[1]).not.toBe(colors[0]);
    probe.remove();
  });

  test('of a file with a new name has both complete paths on a phone, and they break after a folder', async () => {
    await page.viewport(390, 700);
    await render(<Head oldPath="packages/server/src/old-name.ts" />);
    const shown = document.querySelector<HTMLElement>('.nd-diff-path');
    if (!shown) throw new Error('No path');
    expect(shown.innerText.replaceAll('\n', '')).toContain(path);
    expect(shown.innerText).toContain('packages/server/src/old-name.ts');
    expect(shown.scrollWidth).toBeLessThanOrEqual(shown.clientWidth + 1);
    expect(boxOf('path').width).toBeGreaterThan(140);
    expect(boxOf('head').right).toBeLessThanOrEqual(390);
    await expectNoFaults();
  });

  test('is one line on a phone for a changed file, because the tag is only for a different status', async () => {
    await page.viewport(390, 700);
    const own = { path: 'src/server/session.ts', hunks: small, aside: <Checkbox aria-label="Read" /> };
    const screen = await render(<Diff {...own} status="changed" />);
    expect(tagOf()).toBeNull();
    expect(boxOf('head').height).toBeLessThanOrEqual(45);
    await screen.rerender(<Diff {...own} status="changed" statusTag />);
    expect(tagOf()?.textContent).toBe('Changed');
    await screen.rerender(<Diff {...own} status="added" />);
    expect(tagOf()?.textContent).toBe('Added');
    await screen.rerender(<Diff {...own} status="added" statusTag={false} />);
    expect(tagOf()).toBeNull();
  });

  test('of a hunk is one low line, and its action can have an icon', async () => {
    const act = vi.fn();
    const title =
      'export function createSession(user: User, minutes: number, place: Place): Promise<Session> {';
    const hunks = [{ ...small[0], title, oldStart: 10, newStart: 10, lines: small[0]?.lines ?? [] }];
    const actions = (): readonly DiffHunkAction[] => [
      { label: 'Comment', icon: <CloseIcon />, onClick: vi.fn() },
      { label: 'Undo it', icon: <CopyIcon />, onClick: act },
    ];
    const screen = await render(<Diff path="a" hunks={hunks} hunkActions={actions} />);
    const button = screen.getByRole('button', { name: 'Undo it' });
    for (const width of [1000, 480, 390, 320]) {
      await page.viewport(width, 700);
      await frames(2);
      expect(boxOf('bar').height, String(width)).toBe(28);
      // The text of the bar gives way before the words of the actions. The name of an action is always there.
      const words = button.element().querySelector('.nd-diff-act')?.getBoundingClientRect().width ?? 0;
      expect(words > 1, String(width)).toBe(width > 352);
      expect(button.element().getBoundingClientRect().right).toBeLessThanOrEqual(boxOf('bar').right);
      expect(boxOf('range').width, String(width)).toBeGreaterThan(80);
      await expect.element(button).toBeVisible();
    }
    await button.click();
    expect(act).toHaveBeenCalledOnce();
    await expectNoFaults();
    // A new file starts with its first line, and nothing is above it.
    const lines: DiffLine[] = [{ kind: 'added', text: 'a' }];
    await screen.rerender(<Diff path="a" hunks={[{ oldStart: 1, newStart: 1, lines }]} />);
    expect(document.querySelector('.nd-diff-bar')).toBeNull();
    await screen.rerender(
      <Diff path="a" hunks={[{ oldStart: 1, newStart: 1, lines }]} hunkActions={actions} />,
    );
    expect(document.querySelector('.nd-diff-bar')?.textContent).toContain('Line 1');
  });

  test('puts `aside` on the next line only if there is no room, and at the end', async () => {
    await page.viewport(390, 700);
    const screen = await render(<Head wide />);
    for (const dir of ['ltr', 'rtl'] as const) {
      document.documentElement.dir = dir;
      await screen.rerender(<Head wide />);
      expect(boxOf('aside').top).toBeGreaterThanOrEqual(boxOf('path').bottom - 1);
      const [head, aside] = [boxOf('head'), boxOf('aside')];
      const rest = dir === 'ltr' ? head.right - aside.right : aside.left - head.left;
      expect(rest).toBeLessThanOrEqual(14);
    }
  });
});

test.each([360, 1000])('the plus is never on a number, and the hover moves nothing: %s px', async (width) => {
  await page.viewport(width, 700);
  await render(<File hunks={long(12345 - 12000, 12000)} />);
  const row = rowOf('line 12004 ');
  const add = row?.querySelector('.nd-diff-add');
  if (!row || !add) throw new Error('No line');
  const places = (): number[] =>
    [...row.children].flatMap((cell) => {
      const { left, top } = cell.getBoundingClientRect();
      return [left, top];
    });
  const before = places();
  await userEvent.hover(add);
  expect(places()).toEqual(before);
  // It takes the place of the sign, and there is no number there.
  const sign = row.querySelector('.nd-diff-sign');
  const mark = getComputedStyle(sign ?? row, '::before');
  expect(mark.content).toBe('"+"');
  expect(mark.backgroundColor).toMatch(/^rgb\(/);
  expect(add.getBoundingClientRect().right).toBeLessThanOrEqual(
    (sign?.getBoundingClientRect().left ?? 0) + 0.5,
  );
  expect(Number.parseFloat(mark.width)).toBeLessThanOrEqual(sign?.getBoundingClientRect().width ?? 0);
  expect(add.scrollWidth).toBeLessThanOrEqual(add.clientWidth);
});

/** Where the letters are, and not the cell. */
const lettersOf = (cell: Element | null | undefined): number => {
  const style = getComputedStyle(cell ?? document.body);
  return (cell?.getBoundingClientRect().left ?? Number.NaN) + Number.parseFloat(style.paddingLeft);
};

test.each([340, 1000])(
  'number, sign and code are three columns, and the bar starts with the numbers: %s px',
  async (width) => {
    await page.viewport(width, 700);
    await render(<File hunks={small} />);
    const row = rowOf("\tstore: 'memory'");
    const number = row?.querySelector('.nd-diff-old')?.getBoundingClientRect() ?? new DOMRect();
    const edge =
      width === 340 ? number.right : (row?.querySelector('.nd-diff-new')?.getBoundingClientRect().right ?? 0);
    const sign = row?.querySelector('.nd-diff-sign');
    const letter = Number.parseFloat(getComputedStyle(row ?? document.body).fontSize) * 0.6;
    const before = lettersOf(sign) - edge;
    const after = (sign?.getBoundingClientRect().right ?? 0) - lettersOf(sign) - letter;
    for (const space of [before, after]) {
      expect(space).toBeGreaterThanOrEqual(9);
      expect(space).toBeLessThanOrEqual(12);
    }
    // The path starts on the edge of the card. In the card, the bar and the first number start on one line.
    const start = document.querySelector('.nd-diff')?.getBoundingClientRect().left ?? 0;
    const text = document.createRange();
    text.selectNodeContents(document.querySelector('.nd-diff-range') ?? document.body);
    expect(text.getBoundingClientRect().left - start).toBeCloseTo(13, 0);
    expect(boxOf('path').left - start).toBeCloseTo(0, 0);
    expect(boxOf('card').left - start).toBeCloseTo(0, 0);
    expect(number.right - 2 * letter - start).toBeCloseTo(13, 0);
    // The two columns of numbers have a clear gap.
    if (width === 1000) expect(edge - 2 * letter - number.right).toBeGreaterThanOrEqual(19);
  },
);

test('the two numbers stay in a panel of 475 px, and a phone has one', async () => {
  await render(<File hunks={small} />);
  for (const [width, both] of [
    [475, true],
    [440, true],
    [390, false],
  ] as const) {
    await page.viewport(width, 700);
    expect(shownOf('old')[0], String(width)).toBe(both ? 'visible' : 'hidden');
    // A removed line always has its old number.
    expect(shownOf('old')[1]).toBe('visible');
  }
});

test.each([
  { box: true, after: 'a scroll' },
  { box: true, after: 'a jump' },
  { box: false, after: 'a scroll' },
  { box: false, after: 'a jump' },
])('each new width gives its form, and the line stays: $after, box $box', async ({ box: inBox, after }) => {
  await page.viewport(390, 700);
  await render(<File hunks={long(600)} box={inBox} />);
  await frames();
  const scroller = inBox ? view() : document.documentElement;
  const edge = (): number => (inBox ? view().getBoundingClientRect().top : 0);
  scroller.scrollTop = 9000;
  await expect.poll(() => rows().some((row) => row.getBoundingClientRect().top > edge())).toBe(true);
  await frames();
  if (after === 'a scroll') scroller.scrollTop += 50;
  await frames();
  // After a jump, it is the line in the middle. The place is in a long line, and this line gets fewer rows.
  const height = edge() + (after === 'a jump' ? scroller.clientHeight / 2 : 0);
  const line = rows().find((row) => row.getBoundingClientRect().bottom > height + 1);
  const place = (): number => {
    const own = line?.getBoundingClientRect() ?? new DOMRect();
    return (height - own.top) / own.height;
  };
  const start = place();
  for (const [width, form] of [
    [1200, 'visible'],
    [390, 'hidden'],
    [475, 'visible'],
    [390, 'hidden'],
  ] as const) {
    await page.viewport(width, 700);
    await frames();
    expect(new Set(shownOf('old')), String(width)).toEqual(new Set([form]));
    const way = (place() - start) * (line?.getBoundingClientRect().height ?? Number.NaN);
    expect(Math.abs(way), `${String(width)}: ${nameOf(line)}`).toBeLessThan(2.01);
    // CSS changes the form, so the line is still the same element.
    expect(line?.isConnected).toBe(true);
  }
});

test.each(['paper', 'transit'])(
  'it is a well alone, and in a panel it has only its lines: %s',
  async (look) => {
    setLook(look, 'light');
    const screen = await render(<Diff path="a" hunks={small} />);
    expect(styleOfDiff().backgroundColor).toBe(
      look === 'paper' ? 'rgb(234, 231, 224)' : 'rgb(243, 245, 243)',
    );
    expect(styleOfDiff().borderTopLeftRadius).not.toBe('0px');
    await screen.rerender(<Diff path="a" hunks={small} variant="plain" />);
    expect([
      styleOfDiff().backgroundColor,
      styleOfDiff().borderTopLeftRadius,
      styleOfDiff().borderTopWidth,
    ]).toEqual(['rgba(0, 0, 0, 0)', '0px', '0px']);
    // There is no card, so the head keeps its space to the edge of the panel.
    expect(boxOf('path').left - boxOf('card').left).toBeCloseTo(12, 0);
    await expectNoFaults();
  },
);

test.each([{}, { size: 'small' as const }])(
  'the head is a heading on the page, and the card starts below it: %o',
  async (own) => {
    await page.viewport(800, 700);
    const aside = <Checkbox>Read</Checkbox>;
    const screen = await render(
      <Diff path="a" {...own} hunks={small} aside={aside} hunkActions={longAction} />,
    );
    const head = getComputedStyle(document.querySelector('.nd-diff-head') ?? document.body);
    expect([head.backgroundColor, head.borderBottomWidth]).toEqual(['rgba(0, 0, 0, 0)', '0px']);
    expect(getComputedStyle(document.querySelector('.nd-diff') ?? document.body).backgroundColor).toBe(
      'rgba(0, 0, 0, 0)',
    );
    expect(boxOf('card').top).toBe(boxOf('head').bottom);
    // Between them is only the line of the card.
    expect(boxOf('bar').top).toBe(boxOf('card').top + 1);
    expect(boxOf('card').right - boxOf('aside').right).toBeCloseTo(0, 0);
    // A folded file is only its head.
    await screen.rerender(<Diff path="a" {...own} hunks={undefined} added={3} removed={1} aside={aside} />);
    expect(boxOf('card').height).toBe(0);
    expect(document.querySelector('.nd-diff')?.getBoundingClientRect().height).toBe(boxOf('head').height);
    // A fault without lines is one box, and not a box in a box.
    await screen.rerender(<Diff path="a" {...own} state="failed" />);
    expect(styleOfDiff().backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(document.querySelector('.nd-diff-note')?.getBoundingClientRect().width).toBe(boxOf('card').width);
    await screen.rerender(<Diff path="a" {...own} state="binary" />);
    expect(boxOf('card').height).toBeGreaterThan(30);
    await expectNoFaults();
  },
);

describe('the last control of the head', () => {
  const cases: [string, ReactElement][] = [
    [
      'an icon',
      <IconButton key="" label="More">
        <MoreIcon />
      </IconButton>,
    ],
    [
      'a small icon',
      <IconButton key="" size="small" label="More">
        <MoreIcon />
      </IconButton>,
    ],
    [
      'a tiny icon',
      <IconButton key="" size="tiny" label="More">
        <MoreIcon />
      </IconButton>,
    ],
    [
      'an icon with a menu',
      <Menu
        key=""
        trigger={
          <IconButton size="small" label="More">
            <MoreIcon />
          </IconButton>
        }
      >
        <MenuItem>Copy</MenuItem>
      </Menu>,
    ],
    [
      'quiet words',
      <Button key="" size="small" variant="quiet">
        Open
      </Button>,
    ],
    [
      'a button with a ground',
      <Button key="" size="small">
        Open
      </Button>,
    ],
    ['a checkbox', <Checkbox key="">Read</Checkbox>],
  ];
  test.each(cases)('ends on the edge of the card, as a person sees it: %s', async (_, control) => {
    for (const dir of ['ltr', 'rtl']) {
      document.documentElement.dir = dir;
      const screen = await render(
        <div className="test-page">
          <Diff
            path="a"
            hunks={small}
            aside={
              <>
                <Checkbox aria-label="All" />
                {control}
              </>
            }
          />
        </div>,
      );
      const last = document.querySelector('.nd-diff-aside > :last-child');
      const mark = last?.querySelector('.nd-icon');
      const words = document.createRange();
      words.selectNodeContents(last?.querySelector('.nd-choice-text') ?? last ?? document.body);
      const isQuiet = last?.getAttribute('data-variant') === 'quiet';
      const seen = mark
        ? mark.getBoundingClientRect()
        : (last?.matches('.nd-button') && !isQuiet ? last : words).getBoundingClientRect();
      const card = boxOf('card');
      // The two outer dots of More end 2.25 units from the edge of the 16-unit square.
      const inset = mark ? (seen.width * 2.25) / 16 : 0;
      const space = inset + (dir === 'ltr' ? card.right - seen.right : seen.left - card.left);
      expect(space).toBeGreaterThanOrEqual(-0.5);
      expect(space).toBeLessThanOrEqual(1.5);
      await screen.unmount();
    }
  });
});

test.each(['paper', 'transit'])(
  'the numbers of a changed line have the color of its sign: %s',
  async (look) => {
    setLook(look, 'dark');
    await render(<Diff path="a" hunks={small} />);
    for (const row of rows()) {
      const kind = row.getAttribute('data-nd-kind');
      const [number, sign] = ['new', 'sign'].map(
        (name) => getComputedStyle(row.querySelector(`.nd-diff-${name}`) ?? row).color,
      );
      expect(number === sign, String(kind)).toBe(kind === 'added' || kind === 'removed');
    }
  },
);

const weightOf = (selector: string): string =>
  getComputedStyle(document.querySelector(`.nd-diff-path ${selector}`) ?? document.body).fontWeight;

test('the folder is light and the name is strong, in each form of the path', async () => {
  const path = 'packages/server/src/components/session-store.ts';
  for (const width of [1000, 340])
    for (const own of [{}, { size: 'small' as const }, { oldPath: 'src/old.ts' }]) {
      await page.viewport(width, 700);
      const screen = await render(<Diff path={path} {...own} hunks={small} />);
      expect(weightOf(':is(.nd-cut-name-folder, .nd-full-name-folder)')).toBe('400');
      expect(weightOf(':is(.nd-cut-name-start, .nd-full-name-end, .nd-full-name-folder + *)')).toBe('600');
      await screen.unmount();
    }
});

/** The first column of pixels of the path that is not the ground. */
async function firstPixel(): Promise<number> {
  const element = document.querySelector('.nd-diff-names');
  if (!element) throw new Error('No path');
  const image = new Image();
  image.src = `data:image/png;base64,${await page.screenshot({ element, save: false })}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.width, image.height];
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.drawImage(image, 0, 0);
  for (let column = 0; column < image.width; column++) {
    const { data } = context.getImageData(column, 0, 1, image.height);
    const reds = data.filter((_, at) => at % 4 === 0);
    if (Math.max(...reds) - Math.min(...reds) > 60) return column;
  }
  return image.width;
}

test.each([{}, { size: 'small' as const }])(
  'a path that is cut starts on the edge at each width, and a complete one has no mark: %o',
  async (own) => {
    const path = 'packages/server/src/components/session-store.ts';
    await render(
      <div className="test-page">
        <Diff path={path} {...own} hunks={small} />
      </div>,
    );
    await document.fonts.ready;
    const mark = document.querySelector<HTMLElement>('.nd-cut-name-mark');
    // The browser cuts complete letters of about 8 px, so these widths have different rests.
    for (const width of [330, 333, 336]) {
      await page.viewport(width, 300);
      expect(await firstPixel(), String(width)).toBeLessThanOrEqual(2);
    }
    await page.viewport(1000, 300);
    const element = document.querySelector('.nd-diff-names') ?? document.body;
    const complete = await page.screenshot({ element, save: false });
    mark?.remove();
    expect(await page.screenshot({ element, save: false })).toBe(complete);
  },
  30_000,
);

test('the card has a quiet line around it, also beside a changed line', async () => {
  await render(<Diff path="a" hunks={small} />);
  const { borderLeftWidth, borderLeftColor } = styleOfDiff();
  expect(borderLeftWidth).toBe('1px');
  expect(borderLeftColor).not.toBe('rgba(0, 0, 0, 0)');
  // The ground of the line starts beside it.
  expect((rows()[1]?.getBoundingClientRect().left ?? 0) - boxOf('card').left).toBeCloseTo(1, 1);
});

test('while the lines scroll in a box, the head and the corners of the card stay', async () => {
  await page.viewport(800, 700);
  await render(<File box hunks={long(300)} />);
  await frames();
  const [head, card] = [boxOf('head'), boxOf('card')];
  view().scrollTop = 1234;
  await frames();
  expect(boxOf('head').top).toBe(head.top);
  expect(boxOf('card').top).toBe(card.top);
  expect(boxOf('card').height).toBeCloseTo(card.height, 0);
  expect(styleOfDiff().overflowY).toBe('clip');
  expect(view().getBoundingClientRect().top).toBeGreaterThanOrEqual(card.top);
  // The card cuts the lines at its round corners, and no line is above it.
  expect(Number.parseFloat(styleOfDiff().borderTopLeftRadius)).toBeGreaterThan(3);
  const above = document.elementFromPoint(card.left + 200, card.top - 1);
  expect(above?.closest('.nd-diff-view') ?? null).toBeNull();
});

const longAction = (): readonly DiffHunkAction[] => [{ label: 'A long button', onClick: vi.fn() }];

test('in a box, the lines go to the edge, and nothing scrolls to the side', async () => {
  const screen = await render(<File box hunkActions={longAction} />);
  const [bar] = document.querySelectorAll('.nd-diff-bar');
  for (const part of [bar, rows()[1]])
    expect(part?.getBoundingClientRect().right).toBeCloseTo(view().getBoundingClientRect().right, 0);
  for (const hunks of [small, long(300)]) {
    await screen.rerender(<File box hunks={hunks} hunkActions={longAction} />);
    for (const width of [1000, 390, 320]) {
      await page.viewport(width, 700);
      await frames();
      expect(view().scrollWidth).toBe(view().clientWidth);
      expect(getComputedStyle(view()).overflowX).toBe('hidden');
    }
  }
});

test.each(['paper', 'transit'])('the note at the end starts below the code: %s', async (look) => {
  setLook(look, 'light');
  for (const width of [1000, 390]) {
    await page.viewport(width, 700);
    const screen = await render(<File />);
    const code = document.createRange();
    code.selectNodeContents(rowOf('end();')?.querySelector('.nd-diff-code') ?? document.body);
    const note = document.querySelector('.nd-diff-remark');
    expect(note?.textContent).toBe('No line end at the end of the file');
    expect(note?.getBoundingClientRect().left).toBeCloseTo(code.getBoundingClientRect().left, 0);
    await screen.unmount();
  }
});

test('its marks have the prefix of the design system', async () => {
  await render(<File start={[{ id: 'a', side: 'new', line: 12, text: '' }]} />);
  const names = new Set(
    [view(), ...view().querySelectorAll('[class^="nd-diff"]')].flatMap((element) =>
      element.getAttributeNames().filter((name) => name.startsWith('data-')),
    ),
  );
  expect([...names].filter((name) => !name.startsWith('data-nd-'))).toEqual([]);
  expect(names).toContain('data-nd-draft');
});

describe('the states', () => {
  test.each([
    ['binary', 'This file is not a text, so there are no lines to show.'],
    ['unchanged', 'The text did not change.'],
    ['whitespace', 'Only white space changed.'],
  ] as const)('%s', async (state, text) => {
    const screen = await render(<Diff path="a" state={state} />);
    await expect.element(screen.getByText(text)).toBeVisible();
    await screen.rerender(<Diff path="a" state={state} message="Something else" />);
    await expect.element(screen.getByText('Something else')).toBeVisible();
    await expectNoFaults();
  });

  test('a load has a place for the lines, and a refresh keeps the last ones', async () => {
    const screen = await render(<Diff path="a" state="loading" />);
    const file = screen.getByRole('region', { name: 'a' });
    await expect.element(file).toHaveAttribute('aria-busy', 'true');
    expect(document.querySelector('.nd-skeleton')).not.toBeNull();
    await screen.rerender(<Diff path="a" hunks={small} />);
    const first = rows()[0];
    await screen.rerender(<Diff path="a" state="loading" hunks={small} />);
    expect(rows()[0]).toBe(first);
    expect(document.querySelector('.nd-skeleton')).toBeNull();
    await expect.element(screen.getByRole('img', { name: 'Loading…' })).toBeVisible();
    const retry = vi.fn<() => void>();
    await screen.rerender(
      <Diff path="a" state="failed" hunks={small} message="No connection." onRetry={retry} />,
    );
    expect(rows()[0]).toBe(first);
    await expect.element(screen.getByRole('alert')).toHaveTextContent('No connection. Try again');
    await screen.getByRole('button', { name: 'Try again' }).click();
    expect(retry).toHaveBeenCalledOnce();
    await expectNoFaults();
  });

  test('a diff that is cut says so before the lines and after them', async () => {
    const screen = await render(<Diff path="a" state="cut" hunks={small} added={9000} removed={1} />);
    await expect.element(screen.getByText(/^This diff is too large/)).toBeVisible();
    await expect.element(screen.getByText(/^The diff continues/)).toBeVisible();
    await expect.element(screen.getByText('+9,000')).toBeVisible();
  });
});

describe('the bar of a hunk', () => {
  test('has buttons: one is busy, and the others say why they are off', async () => {
    const press = vi.fn<(start: number) => void>();
    const actions =
      (busy: number): NonNullable<DiffProps['hunkActions']> =>
      ({ oldStart }) => [
        {
          label: 'Revert',
          onClick: () => press(oldStart),
          busy: busy === oldStart,
          ...(busy > 0 && busy !== oldStart && { offReason: 'Another part is being reverted' }),
        },
      ];
    const screen = await render(<File hunkActions={actions(0)} />);
    const buttons = screen.getByRole('button', { name: 'Revert' });
    await buttons.nth(1).click();
    expect(press).toHaveBeenCalledExactlyOnceWith(40);
    await screen.rerender(<File hunkActions={actions(40)} />);
    await expect.element(buttons.nth(1)).toHaveAttribute('aria-busy', 'true');
    await expect.element(buttons.nth(1)).toHaveFocus();
    await userEvent.hover(buttons.nth(0));
    await expect.element(screen.getByRole('tooltip')).toHaveTextContent('Another part is being reverted');
    await expectNoFaults();
  });

  test('a second click does not press the button of the next part, and the focus stays in the diff', async () => {
    const press = vi.fn<(start: number) => void>();
    function Parts(): ReactElement {
      const [hunks, setHunks] = useState(() =>
        [10, 40, 70].map((start): DiffHunk => ({
          oldStart: start,
          newStart: start,
          lines: [{ kind: 'added', text: 'one line' }],
        })),
      );
      return (
        <File
          hunks={hunks}
          hunkActions={(hunk) => [
            {
              label: 'Revert',
              onClick: () => {
                press(hunk.oldStart);
                setHunks(hunks.filter((other) => other !== hunk));
              },
            },
          ]}
        />
      );
    }
    const screen = await render(<Parts />);
    const button = screen.getByRole('button', { name: 'Revert' }).first();
    const { x, y } = button.element().getBoundingClientRect();
    const body = document.body.getBoundingClientRect();
    const position = { x: x - body.x + 8, y: y - body.y + 8 };
    await userEvent.click(document.body, { position });
    expect(screen.getByRole('table').element()).toHaveFocus();
    await userEvent.click(document.body, { position });
    expect(press.mock.calls).toEqual([[10]]);
  });
});

const draftOn = (line: number): DiffDraft => ({ id: `own ${String(line)}`, side: 'new', line, text: '' });

describe('a comment', () => {
  test('is written in a box below its line', async () => {
    const screen = await render(<File />);
    await comment('Comment on line 12').click();
    const area = box('Comment on line 12');
    await expect.element(area).toHaveFocus();
    await expect.element(screen.getByRole('button', { name: 'Add' })).toBeDisabled();
    const [line, place] = [rowOf('\tsecure'), area.element().closest('.nd-diff-extra')];
    expect(line?.nextElementSibling).toBe(place);
    await userEvent.keyboard('Is it safe?{Control>}{Enter}{/Control}');
    await expect.element(area).not.toBeInTheDocument();
    await expect.element(screen.getByText('Is it safe?')).toBeVisible();
    await expect.element(comment('Comment on line 12')).toHaveFocus();
    await expectNoFaults();
    await comment('Remove the comment: Line 12').click();
    await expect.element(screen.getByText('Is it safe?')).not.toBeInTheDocument();
  });

  test('on a removed line has its own name, and Escape closes only the box', async () => {
    const key = vi.fn<(event: KeyboardEvent) => void>();
    document.addEventListener('keydown', key);
    await render(<File />);
    await comment('Comment on removed line 11').click();
    await expect.element(box('Comment on removed line 11')).toHaveFocus();
    await userEvent.keyboard('{Escape}');
    await expect.element(box('Comment on removed line 11')).not.toBeInTheDocument();
    await expect.element(comment('Comment on removed line 11')).toHaveFocus();
    expect(key).not.toHaveBeenCalled();
    document.removeEventListener('keydown', key);
  });

  test('keeps its text, the focus and the caret when its line moves to a different slice', async () => {
    const screen = await render(<File hunks={long(60)} />);
    await comment('Comment on line 40').click();
    await userEvent.keyboard('one two');
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    const before = box('Comment on line 40').element();
    // Thirty lines more above it
    await screen.rerender(<File hunks={long(90, -29)} />);
    const area = box('Comment on line 40');
    await expect.element(area).toHaveFocus();
    expect(area.element()).not.toBe(before);
    await userEvent.keyboard('+');
    await expect.element(area).toHaveValue('one +two');
  });

  test('without its line shows above the lines with a reason, and a draft too', async () => {
    const lost: DiffComment[] = [
      { id: 'a', side: 'new', line: 12, text: 'Old one', lostReason: 'The line is new.' },
      { id: 'b', side: 'old', line: 500, text: 'Far one' },
    ];
    const screen = await render(
      <File comments={lost} start={[{ id: 'c', side: 'new', line: 600, text: 'My text' }]} />,
    );
    const place = document.querySelector('.nd-diff-lost');
    expect(place?.textContent).toContain('Line 12: The line is new.Old one');
    expect(place?.textContent).toContain('Removed line 500: This line is not in the diff now.Far one');
    expect(place?.textContent).toContain('Line 600: This line is not in the diff now.My text');
    await screen.getByRole('button', { name: 'Remove the comment: Removed line 500' }).click();
    await expect.element(screen.getByText('Far one')).not.toBeInTheDocument();
  });

  test('stays with its text after Escape, and the focus goes to its line and back', async () => {
    const screen = await render(<File />);
    await comment('Comment on line 12').click();
    await userEvent.keyboard('Is it safe?{Escape}');
    await expect.element(comment('Comment on line 12')).toHaveFocus();
    await expect.element(box('Comment on line 12')).toHaveValue('Is it safe?');
    await userEvent.keyboard('{Enter}');
    await expect.element(box('Comment on line 12')).toHaveFocus();
    // Only a button removes it.
    await screen.getByRole('button', { name: 'Cancel' }).click();
    await expect.element(box('Comment on line 12')).not.toBeInTheDocument();
    await expect.element(comment('Comment on line 12')).toHaveFocus();
  });

  test('that lost its line has its text, a reason, an edit and a remove', async () => {
    const changed = vi.fn<(drafts: readonly DiffDraft[]) => void>();
    const start = [
      { id: 'a', side: 'new', line: 12, text: 'My text', lostReason: 'The file went away.' },
      { id: 'b', side: 'new', line: 13, text: 'Second', lostReason: 'The file went away.' },
    ] as const;
    const screen = await render(<File start={start} onDrafts={changed} />);
    const place = document.querySelector('.nd-diff-lost');
    expect(place?.textContent).toBe('Line 12: The file went away.My textLine 13: The file went away.Second');
    expect(document.querySelector('textarea')).toBeNull();
    await expectNoFaults();
    await screen.getByRole('button', { name: 'Edit the comment: Line 12' }).click();
    await expect.element(box('Comment on line 12')).toHaveFocus();
    await userEvent.keyboard(' is new');
    // Escape closes the box, and nobody loses a text that has no other place.
    await userEvent.keyboard('{Escape}');
    await expect.element(screen.getByRole('button', { name: 'Edit the comment: Line 12' })).toHaveFocus();
    expect(place?.textContent).toContain('My text is new');
    expect(changed.mock.lastCall?.[0][0]).toEqual({ ...start[0], text: 'My text is new' });
    // The line of the same number can have a draft of its own.
    await comment('Comment on line 12').click();
    await expect.element(box('Comment on line 12')).toHaveFocus();
    await userEvent.keyboard('Other');
    const all = changed.mock.lastCall?.[0] ?? [];
    expect(all.map(({ text }) => text)).toEqual(['My text is new', 'Second', 'Other']);
    expect(new Set(all.map(({ id }) => id)).size).toBe(3);
    await screen.getByRole('button', { name: 'Remove the comment: Line 13' }).click();
    expect(changed.mock.lastCall?.[0].map(({ text }) => text)).toEqual(['My text is new', 'Other']);
  });

  test('that loses its line while the user writes keeps the focus and the caret', async () => {
    const screen = await render(<File hunks={long(60)} />);
    await comment('Comment on line 40').click();
    await userEvent.keyboard('one two{ArrowLeft}{ArrowLeft}{ArrowLeft}');
    await screen.rerender(<File hunks={long(20)} />);
    await expect.element(box('Comment on line 40')).toHaveFocus();
    expect(document.querySelector('.nd-diff-lost textarea')).not.toBeNull();
    await userEvent.keyboard('+');
    await expect.element(box('Comment on line 40')).toHaveValue('one +two');
    // And back
    await screen.rerender(<File hunks={long(60)} />);
    await expect.element(box('Comment on line 40')).toHaveFocus();
    expect(document.querySelector('.nd-diff-view textarea')).not.toBeNull();
  });

  test('is not lost while the lines load', async () => {
    const draft: DiffDraft = { id: 'a', side: 'new', line: 12, text: 'My text' };
    const own = { path: 'a.ts', drafts: [draft], onDraftsChange: vi.fn(), onCommentAdd: vi.fn() };
    const screen = await render(<Diff {...own} state="loading" />);
    expect(document.querySelector('.nd-diff-lost')).toBeNull();
    await screen.rerender(<Diff {...own} hunks={small} />);
    await expect.element(box('Comment on line 12')).toHaveValue('My text');
    // It was there from the start.
    await expect.element(box('Comment on line 12')).not.toHaveFocus();
    await screen.rerender(<Diff {...own} state="unchanged" />);
    expect(document.querySelector('.nd-diff-lost')?.textContent).toContain('My text');
  });

  test.each([true, false])('that the application opens takes the focus, in a box: %s', async (inBox) => {
    const first: DiffDraft = { id: 'first', side: 'new', line: 2, text: 'There before' };
    const screen = await render(
      <File
        hunks={long(400)}
        box={inBox}
        start={[first]}
        hunkActions={(_, add) => [
          { label: 'Comment', onClick: () => add([draftOn(300)]) },
          { label: 'Load', onClick: () => add([draftOn(4), draftOn(5)]) },
        ]}
      />,
    );
    await frames();
    await expect.element(box('Comment on line 2')).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
    // More than one are not a box that the user opened.
    await screen.getByRole('button', { name: 'Load' }).click();
    await expect.element(box('Comment on line 5')).toBeInTheDocument();
    expect(document.activeElement?.tagName).not.toBe('TEXTAREA');
    await screen.getByRole('button', { name: 'Comment', exact: true }).click();
    await expect.element(box('Comment on line 300')).toHaveFocus();
    await frames(12);
    const whole = box('Comment on line 300').element().closest('[data-nd-draft]');
    const { top, bottom } = whole?.getBoundingClientRect() ?? new DOMRect(0, 1e5);
    // WebKit scrolls in whole pixels.
    expect(top).toBeGreaterThanOrEqual(-1);
    expect(bottom).toBeLessThanOrEqual(701);
    await userEvent.keyboard('Text');
    await expect.element(box('Comment on line 300')).toHaveValue('Text');
  });

  test('has the words of the application', async () => {
    const own = { path: 'a.ts', hunks: small, onDraftsChange: vi.fn(), onCommentAdd: vi.fn() };
    const drafts: DiffDraft[] = [
      { id: 'a', side: 'new', line: 12, text: '' },
      { id: 'b', side: 'new', line: 90, text: '' },
    ];
    const screen = await render(
      <Diff {...own} drafts={drafts} commentPlaceholder="Ask or explain" commentAddLabel="Note it" />,
    );
    expect(screen.getByPlaceholder('Ask or explain').elements()).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Note it' }).elements()).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Add', exact: true }).elements()).toHaveLength(0);
  });

  test('a new one draws only its own slice again', async () => {
    const name = vi.fn<(line: number) => string>((line) => `Comment on line ${String(line)}`);
    const words = { commentOnLine: name };
    await render(
      <Translation words={words}>
        <File hunks={long(1000)} />
      </Translation>,
    );
    await frames();
    name.mockClear();
    await comment('Comment on line 3').click();
    await expect.element(box('Comment on line 3')).toHaveFocus();
    expect(new Set(name.mock.calls.map(([line]) => Math.floor(line / 50)))).toEqual(new Set([0]));
  });

  test('the lines are one tab stop, and the arrow keys go also to a slice without rows', async () => {
    await render(<File hunks={long(400)} />);
    await frames();
    expect(document.querySelectorAll('.nd-diff-add[tabindex="0"]')).toHaveLength(1);
    await userEvent.tab();
    await expect.element(comment('Comment on line 1')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(comment('Comment on line 2')).toHaveFocus();
    await userEvent.keyboard('{End}');
    await expect.element(comment('Comment on line 400')).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{Home}');
    await expect.element(comment('Comment on line 1')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(box('Comment on line 1')).toHaveFocus();
  });
});

const codeOf = (text: string): HTMLElement => {
  const code = rowOf(text)?.querySelector<HTMLElement>('.nd-diff-code');
  if (!code) throw new Error('No line');
  return code;
};
/** Longer than the time that a click waits for a second one. */
const wait = (): Promise<void> => new Promise((done) => setTimeout(done, 450));

test.each([
  { width: 340, dir: 'ltr' },
  { width: 1000, dir: 'ltr' },
  { width: 340, dir: 'rtl' },
  { width: 1000, dir: 'rtl' },
])(
  'a comment has quiet words beside its button, or below its text: $width px, $dir',
  async ({ width, dir }) => {
    await page.viewport(width, 700);
    document.documentElement.dir = dir;
    const comments: DiffComment[] = [
      {
        id: 'lost',
        side: 'new',
        line: 90,
        text: 'The first one',
        lostReason: 'It went away.',
        detail: 'Not sent yet',
      },
      { id: 'long', side: 'new', line: 10, text: 'some words '.repeat(30), detail: 'Not sent yet' },
      { id: 'none', side: 'new', line: 12, text: 'The last one', detail: '' },
    ];
    await render(<Diff path="a" hunks={small} comments={comments} onCommentRemove={vi.fn()} />);
    const boxes = [...document.querySelectorAll<HTMLElement>('.nd-diff-comment')];
    // A screen reader reads it after the comment and before the button.
    expect(boxes.map((each) => each.innerText.replaceAll(/\s+/g, ' ').trim())).toEqual([
      'Line 90: It went away. The first one Not sent yet',
      `${'some words '.repeat(30)}Not sent yet`,
      'The last one',
    ]);
    for (const each of boxes.slice(0, 2)) {
      const boxIn = (name: string): DOMRect =>
        each.querySelector(`.nd-diff-${name}`)?.getBoundingClientRect() ?? new DOMRect();
      const [all, said, detail, tool] = [
        each.getBoundingClientRect(),
        boxIn('said'),
        boxIn('detail'),
        boxIn('tools'),
      ] as const;
      expect(detail.left).toBeGreaterThanOrEqual(all.left);
      expect(detail.right).toBeLessThanOrEqual(all.right);
      const isBeside = detail.right <= tool.left || detail.left >= tool.right;
      if (width === 340) expect(detail.top).toBeGreaterThanOrEqual(said.bottom);
      else {
        expect(isBeside).toBe(true);
        expect(Math.abs(detail.top + detail.height / 2 - tool.top - tool.height / 2)).toBeLessThan(4);
        expect(detail.right <= said.left || detail.left >= said.right).toBe(true);
      }
    }
    expect(boxes[2]?.querySelector('.nd-diff-detail')).toBeNull();
    await expectNoFaults();
  },
);

describe('a press', () => {
  const text = { position: { x: 45, y: 8 } };

  test('with a finger opens the box at once, and with a mouse a moment later', async () => {
    await render(<File />);
    tap(codeOf('};'), 'touch');
    await expect.element(box('Comment on line 13')).toHaveFocus();
    await userEvent.click(codeOf('const session'), text);
    await expect.element(box('Comment on line 10')).toHaveFocus();
    // A second click on the line goes to its box, as with the number.
    await userEvent.click(codeOf('const session'), text);
    await wait();
    expect(document.querySelectorAll('textarea')).toHaveLength(2);
    expect(getComputedStyle(rowOf('};') ?? document.body).cursor).toBe('pointer');
  });

  test('that selects a text opens nothing: a double click, and a drag in one line or over many', async () => {
    await render(<File />);
    await userEvent.dblClick(codeOf('const session'), text);
    await wait();
    expect(String(document.getSelection()).trim()).toMatch(/^(?:const|session)$/);
    expect(document.querySelector('textarea')).toBeNull();
    // This click takes the selection away.
    await userEvent.click(codeOf('};'), { position: { x: 200, y: 8 } });
    await wait();
    expect(document.querySelector('textarea')).toBeNull();
    for (const [from, to] of [
      ['const session', 'const session'],
      ['const session', '};'],
    ] as const) {
      document.getSelection()?.removeAllRanges();
      await userEvent.dragAndDrop(codeOf(from), codeOf(to), {
        sourcePosition: { x: 40, y: 8 },
        targetPosition: { x: from === to ? 120 : 48, y: 8 },
      });
      await wait();
      expect(String(document.getSelection()).length, to).toBeGreaterThan(3);
      expect(document.querySelector('textarea')).toBeNull();
    }
  });

  test('with a key, a different button, on a link or without comments opens nothing', async () => {
    const screen = await render(<File />);
    for (const modifier of ['Shift', 'Control', 'Alt', 'Meta'] as const) {
      document.getSelection()?.removeAllRanges();
      await userEvent.click(codeOf('};'), { ...text, modifiers: [modifier] });
    }
    document.getSelection()?.removeAllRanges();
    await userEvent.click(codeOf('};'), { ...text, button: 'middle' });
    // An extension of the browser can make a link of an address.
    const link = Object.assign(document.createElement('a'), { textContent: 'link' });
    codeOf('};').append(link);
    await userEvent.click(link);
    link.remove();
    await wait();
    expect(document.querySelector('textarea')).toBeNull();
    await screen.rerender(<Diff path="a" hunks={small} />);
    document.getSelection()?.removeAllRanges();
    await userEvent.click(codeOf('};'), text);
    await wait();
    expect(document.querySelector('textarea')).toBeNull();
    expect(getComputedStyle(rowOf('};') ?? document.body).cursor).not.toBe('pointer');
  });

  test('that waits keeps a draft that comes in the meantime', async () => {
    const change = vi.fn<(drafts: readonly DiffDraft[]) => void>();
    const file = (drafts: readonly DiffDraft[]): ReactElement => (
      <Diff path="a" hunks={small} drafts={drafts} onDraftsChange={change} onCommentAdd={vi.fn()} />
    );
    const screen = await render(file([]));
    await userEvent.click(codeOf('};'), text);
    await screen.rerender(file([{ id: 'other', side: 'new', line: 10, text: 'A text' }]));
    await wait();
    expect(change).toHaveBeenCalledOnce();
    expect(change.mock.calls[0]?.[0].map(({ line }) => line)).toEqual([10, 13]);
  });

  test('that ends a selection opens nothing', async () => {
    await render(<File />);
    const code = rowOf('};')?.querySelector('.nd-diff-code');
    if (!code) throw new Error('No line');
    document.getSelection()?.selectAllChildren(code);
    tap(code, 'touch');
    await frames(2);
    expect(document.querySelector('textarea')).toBeNull();
  });
});

describe.each([true, false])('many lines, in a box: %s', (inBox) => {
  const scroller = (): Element => (inBox ? view() : (document.scrollingElement ?? document.body));
  /** The row at a height of the screen. A slice that the browser skips has rows, but they have no correct place. */
  const rowAt = (height: number): HTMLElement | undefined => {
    const edge = (inBox ? view().getBoundingClientRect().top : 0) + height;
    const below = (element: Element): boolean => element.getBoundingClientRect().bottom > edge;
    return [...(slices().find(below)?.querySelectorAll<HTMLElement>('.nd-diff-line') ?? [])].find(below);
  };

  test('only the slices near the screen have rows, and all text is there', async () => {
    await render(<File hunks={long(2000)} box={inBox} />);
    await frames();
    expect(rows().length).toBeLessThanOrEqual(200);
    expect(slices()).toHaveLength(41);
    for (const number of [1, 700, 2000]) expect(view().textContent).toContain(`line ${String(number)} end`);
    scroller().scrollTop = 20_000;
    await expect.poll(() => rows().length > 0 && rowOf('line 1 ') === undefined).toBe(true);
    await frames();
    expect(rows().length).toBeLessThanOrEqual(250);
    expect(view().textContent).toContain('line 1 end');
    await expectNoFaults();
  });

  test('a slice out of view keeps its height, and a new width clears it', async () => {
    await render(<File hunks={long(1000)} box={inBox} />);
    await frames();
    const [first] = slices();
    const height = first?.getBoundingClientRect().height ?? 0;
    expect(height).toBeGreaterThan(51 * 21 + 100);
    scroller().scrollTop = 15_000;
    await expect.poll(() => first?.querySelector('.nd-diff-text')).not.toBeNull();
    await frames();
    expect(first?.getBoundingClientRect().height).toBeCloseTo(height, 0);
    await page.viewport(700, 700);
    await expect.poll(() => first?.getBoundingClientRect().height).toBeCloseTo(50 * 21, 0);
    // Many new widths, one after the other
    for (let width = 700; width > 600; width -= 10) {
      view().style.inlineSize = `${String(width)}px`;
      await frames(1);
    }
    await frames();
    expect(slices().filter((slice) => slice.style.contentVisibility !== '')).toEqual([]);
  });

  test('the line that a person reads stays in its place, up and down', async () => {
    await render(<File hunks={long(2000)} box={inBox} />);
    await frames();
    scroller().scrollTop = 25_000;
    await expect.poll(() => nameOf(rowAt(0))).not.toMatch(/^(?:|line \d\d?)$/);
    await frames();
    // Up, nobody measured the slices before.
    for (const step of [...Array.from({ length: 16 }, () => -300), 300, 300]) {
      const line = nameOf(rowAt(20));
      const before = topOf(`${line} `);
      scroller().scrollTop += step;
      await frames(4);
      expect(topOf(`${line} `) - before, line).toBeCloseTo(-step, -1);
    }
  });

  test('after a jump, the line in the middle stays in its place', async () => {
    await render(<File hunks={long(2000)} box={inBox} />);
    await frames();
    for (const top of [9000, 25_000, 22_900, 12_000]) {
      scroller().scrollTop = top;
      // The browser shows the text first.
      await new Promise((done) => requestAnimationFrame(done));
      await new Promise((done) => setTimeout(done));
      const { left } = view().getBoundingClientRect();
      const height = (inBox ? view().getBoundingClientRect().top : 0) + scroller().clientHeight / 2;
      const [node, offset] = letterAt(left + 200, height);
      const own = node.parentElement?.closest('.nd-diff-code')?.textContent;
      const before = own ?? (node.textContent ?? '').slice(0, offset + 13);
      const name = [...before.matchAll(/line \d+(?= end)/g)].at(-1)?.[0] ?? 'nothing';
      await frames();
      expect(Math.abs(topOf(`${name} `) - height), `${String(top)}: ${name}`).toBeLessThan(90);
    }
  });

  test('a scroll to the end stays at the end', async () => {
    await render(<File hunks={long(2000)} box={inBox} />);
    await frames();
    scroller().scrollTop = scroller().scrollHeight;
    await expect.poll(() => rowOf('line 2000')).toBeDefined();
    await frames();
    const { scrollTop, scrollHeight, clientHeight } = scroller();
    expect(scrollHeight - clientHeight - scrollTop).toBeLessThanOrEqual(1.5);
  });

  test('a text that the browser finds stays marked when the rows come', async () => {
    await render(<File hunks={long(2000)} box={inBox} />);
    await frames();
    const find: unknown = Reflect.get(window, 'find');
    if (typeof find !== 'function') throw new Error('This browser cannot find a text');
    expect(find.call(window, 'line 1500 end')).toBe(true);
    // The find function of the browser scrolls to the middle. This one does not do it in each browser.
    const match = document.getSelection()?.getRangeAt(0).getBoundingClientRect();
    scroller().scrollTop += (match?.top ?? 0) - 350;
    await expect.poll(() => rowOf('line 1500')).toBeDefined();
    await frames();
    const selection = document.getSelection();
    expect(selection?.toString()).toBe('line 1500 end');
    expect(rowOf('line 1500')?.contains(selection?.anchorNode ?? null)).toBe(true);
    const top = topOf('line 1500');
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(700);
  });

  test('the text that the browser finds is never drawn again while the window has no focus', async () => {
    await render(<File hunks={long(2000)} box={inBox} />);
    await frames();
    // The keys that open the find function come before, and in some browsers after.
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true }));
    window.dispatchEvent(new Event('blur'));
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true }));
    // Two words, one after the other, and each one is far from the last one.
    for (const name of ['line 1500 end', 'line 700 end']) {
      const found = slices().find((slice) => slice.textContent.includes(name));
      const text = found?.querySelector('.nd-diff-text')?.firstChild;
      if (!found || !text) throw new Error(`${name} is not a text`);
      const at = (text.textContent ?? '').indexOf(name);
      const range = document.createRange();
      range.setStart(text, at);
      range.setEnd(text, at + name.length);
      // The find function of the browser scrolls it to the middle. It makes no selection, so the page does not know the place.
      const { top: start, height } = range.getBoundingClientRect();
      const edge = inBox ? view().getBoundingClientRect().top : 0;
      scroller().scrollTop += start + height / 2 - edge - scroller().clientHeight / 2;
      await new Promise((done) => setTimeout(done, 1000));
      expect(text.isConnected, name).toBe(true);
      const { top, bottom } = range.getBoundingClientRect();
      expect(top, name).toBeGreaterThan(0);
      expect(bottom, name).toBeLessThan(700);
      expect(String(range)).toBe(name);
    }
    // A scroll by hand is the person, so the lines come.
    window.dispatchEvent(new WheelEvent('wheel'));
    scroller().scrollTop += 30;
    await expect.poll(() => rowOf('line 700 ')).toBeDefined();
    window.dispatchEvent(new Event('focus'));
  });

  test('while the find function has the focus, the text on the screen stays', async () => {
    await render(<File hunks={long(2000)} box={inBox} />);
    await frames();
    window.dispatchEvent(new Event('blur'));
    scroller().scrollTop = 20_000;
    await frames();
    const edge = inBox ? view().getBoundingClientRect().top : 0;
    const shown = slices().find((slice) => slice.getBoundingClientRect().bottom > edge + 1);
    expect(shown?.querySelector('.nd-diff-text')).not.toBeNull();
    window.dispatchEvent(new Event('focus'));
    expect(shown?.querySelector('.nd-diff-text')).toBeNull();
  });

  test('a selection stays, and a copy has only the text of the lines', async () => {
    const screen = await render(
      <>
        <File
          hunks={long(400)}
          box={inBox}
          comments={[{ id: 'a', side: 'new', line: 3, text: 'A comment' }]}
        />
        <textarea aria-label="Copy" />
      </>,
    );
    await frames();
    const start = rowOf('line 2 ')?.querySelector('.nd-diff-code')?.firstChild;
    const text = slices()[5]?.querySelector('.nd-diff-text')?.firstChild;
    if (!start || !text) throw new Error('No text');
    const end = (text.textContent ?? '').indexOf('line 260 end') + 'line 260'.length;
    document.getSelection()?.setBaseAndExtent(start, 5, text, end);
    slices()[5]?.scrollIntoView();
    await expect.poll(() => rowOf('line 260')).toBeDefined();
    scroller().scrollTop = 0;
    await frames();
    const selection = document.getSelection();
    expect(selection?.anchorNode?.textContent).toBe('line 2 end');
    expect(selection?.focusNode?.textContent?.slice(0, selection.focusOffset)).toBe('line 260');
    view().focus({ preventScroll: true });
    await userEvent.copy();
    await screen.getByRole('textbox', { name: 'Copy' }).click();
    await userEvent.paste();
    const area = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Copy"]');
    const copied = area?.value.split('\n') ?? [];
    expect(copied).toHaveLength(259);
    expect(copied[0]).toBe('2 end');
    expect(copied[1]).toBe('line 3 end');
    expect(copied.at(-1)).toBe('line 260');
  });

  test('a slice with the focus or an open box keeps its rows', async () => {
    await render(<File hunks={long(1000)} box={inBox} />);
    await frames();
    await comment('Comment on line 5').click();
    await userEvent.keyboard('Text');
    scroller().scrollTop = 15_000;
    await expect.poll(() => rowOf('line 60 ')).toBeUndefined();
    await frames();
    await expect.element(box('Comment on line 5')).toHaveValue('Text');
    await expect.element(box('Comment on line 5')).toHaveFocus();
  });
});

describe('the box', () => {
  test('is the only one that scrolls, and keeps its position for the application', async () => {
    const tell = vi.fn<(position: DiffPosition) => void>();
    const first = await render(<File hunks={long(2000)} box onPosition={tell} />);
    await frames();
    const scrolls = [...document.querySelectorAll('.nd-diff, .nd-diff *')].filter((element) =>
      /auto|scroll/.test(getComputedStyle(element).overflowY),
    );
    expect(scrolls).toEqual([view()]);
    view().scrollTop = 21_000;
    await expect.poll(() => tell.mock.lastCall?.[0].line ?? 0).toBeGreaterThan(100);
    const position = tell.mock.lastCall?.[0];
    if (!position) throw new Error('No position');
    const name = `line ${String(position.line)} `;
    await expect.poll(() => rowOf(name)).toBeDefined();
    const top = topOf(name);
    await first.unmount();
    await render(<File hunks={long(2000)} box position={position} />);
    await frames();
    expect(Math.abs(topOf(name) - top)).toBeLessThan(2);
  });

  test('a refresh with new lines above keeps the place of reading', async () => {
    const screen = await render(<File hunks={long(1000)} box />);
    await frames();
    slices()[6]?.scrollIntoView();
    await expect.poll(() => rowOf('line 300 ')).toBeDefined();
    await frames();
    const top = topOf('line 300 ');
    await screen.rerender(<File hunks={long(1030, -29)} box />);
    await frames();
    expect(Math.abs(topOf('line 300 ') - top)).toBeLessThan(2);
  });
});

test('the numbers leave a side with zero out, and have the colors of the meter', async () => {
  const counts = [
    [12, 3, '12 added, 3 removed', '+12−3'],
    [5, 0, '5 added', '+5'],
    [0, 7, '7 removed', '−7'],
    [1944, 1_234_567, '1,944 added, 1,234,567 removed', '+1,944−1,234,567'],
    [0, 0, '', ''],
  ] as const;
  await render(
    <main>
      {counts.map(([added, removed]) => (
        <DiffCount key={`${String(added)} ${String(removed)}`} added={added} removed={removed} />
      ))}
      <DiffMeter decorative added={1} removed={1} />
    </main>,
  );
  const marks = [...document.querySelectorAll('.nd-diff-count')];
  expect(marks.map((mark) => mark.querySelector('.nd-hidden')?.textContent ?? '')).toEqual(
    counts.map(([, , heard]) => heard),
  );
  expect(marks.map(({ textContent }) => textContent.replace(/^.*(?:added|removed)/, ''))).toEqual(
    counts.map(([, , , text]) => text),
  );
  expect(marks.at(-1)?.getBoundingClientRect().width).toBe(0);
  for (const scheme of ['light', 'dark'] as const) {
    setLook('transit', scheme);
    const colors = [...(marks[0]?.querySelectorAll('[aria-hidden]') ?? [])].map(
      (side) => getComputedStyle(side).color,
    );
    const bars = [...document.querySelectorAll('.nd-meter-part')].map(
      (part) => getComputedStyle(part).backgroundColor,
    );
    expect(colors).toEqual(bars);
  }
  await expectNoFaults();
});

test('the small form shows 400 lines, and then all', async () => {
  const screen = await render(<Diff path="a" size="small" hunks={long(500)} />);
  expect(view().textContent).toContain('line 400 end');
  expect(view().textContent).not.toContain('line 401 end');
  await screen.getByRole('button', { name: 'Show all 500 lines' }).click();
  expect(view().textContent).toContain('line 500 end');
  await expect.element(screen.getByRole('button', { name: /Show all/ })).not.toBeInTheDocument();
  expect(document.activeElement).toBe(view());
  await screen.rerender(<Diff path="a" size="small" hunks={long(400)} />);
  await expect.element(screen.getByRole('button', { name: /Show all/ })).not.toBeInTheDocument();
});

const left = (node: Node | null | undefined): number => {
  const range = document.createRange();
  if (node) range.setStart(node, 0);
  if (node) range.setEnd(node, 1);
  return range.getBoundingClientRect().left;
};

test('the text of a far slice starts where the text of a row starts', async () => {
  await render(<Diff path="a" hunks={long(1000)} />);
  await frames();
  const code = rows()[1]?.querySelector('.nd-diff-code')?.firstChild;
  const text = slices().at(-1)?.querySelector('.nd-diff-text')?.firstChild;
  expect(Math.abs(left(code) - left(text))).toBeLessThan(1);
});

test('the server HTML starts without a fault', async () => {
  const file = <File hunks={long(300)} />;
  const host = document.body.appendChild(document.createElement('div'));
  // A browser has layout effects, and React 18 warns about them here. On a real server, there are none.
  host.append(...new DOMParser().parseFromString(renderToString(file), 'text/html').body.children);
  const fault = vi.spyOn(console, 'error');
  const root = hydrateRoot(host, file);
  await frames();
  expect(rows().length).toBeGreaterThan(45);
  expect(fault).not.toHaveBeenCalled();
  root.unmount();
  host.remove();
  fault.mockRestore();
});

test('the browser takes the counts of the server without a change', async () => {
  const { locale } = Intl.NumberFormat('de').resolvedOptions();
  const counts = (
    <Translation words={{ locale }}>
      <DiffCount added={1944} removed={12_000} />
    </Translation>
  );
  const host = document.createElement('div');
  document.body.append(host);
  host.append(...new DOMParser().parseFromString(renderToString(counts), 'text/html').body.children);
  const faults: unknown[] = [];
  const root = hydrateRoot(host, counts, {
    onRecoverableError: (fault) => {
      faults.push(fault);
    },
  });
  await new Promise((done) => {
    setTimeout(done, 100);
  });
  expect(faults).toEqual([]);
  expect(host.textContent).toContain('+1.944−12.000');
  root.unmount();
  host.remove();
});
