import './rooms.css';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Checkbox,
  CloseIcon,
  CodeFiles,
  CopyIcon,
  IconButton,
  LineRemark,
  Menu,
  MenuItem,
  MoreIcon,
  Tag,
  type CodeFile,
  type CodeFilesAction,
  type CodeFilesProps,
  type DiffHunk,
  type DiffLine,
} from '../src/index.ts';
import { finger, small as smallControls } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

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

type OneProps = CodeFile &
  Pick<CodeFilesProps, 'variant' | 'size' | 'statusTag' | 'wrap' | 'hunkActions' | 'onNeedLines'> & {
    aside?: ReactNode;
  };

/** A view with one file. */
function One({
  aside,
  variant,
  size,
  statusTag,
  hunkActions,
  onNeedLines,
  wrap,
  ...file
}: OneProps): ReactElement {
  return (
    <CodeFiles
      label="Changes"
      files={[file]}
      variant={variant}
      statusTag={statusTag}
      wrap={wrap}
      hunkActions={hunkActions}
      onNeedLines={onNeedLines}
      {...(size && { size })}
      {...(aside !== undefined && { aside: () => aside })}
    />
  );
}

const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-listing-line')];
const rowOf = (text: string): HTMLElement | undefined =>
  rows().find((row) => row.querySelector('.nd-listing-text')?.textContent.startsWith(text));
/** The sign, without the word for a screen reader, which some browsers write behind it. */
const signOf = (row: Element | undefined): string =>
  /^"([+−])"/.exec(row ? getComputedStyle(row, '::before').content : '')?.[1] ?? '';
const frames = async (count = 6): Promise<void> => {
  for (let at = 0; at < count; at++) await new Promise((done) => requestAnimationFrame(done));
};
const tagOf = (): Element | null => document.querySelector('.nd-listing-head .nd-tag');
const styleOfBox = (): CSSStyleDeclaration =>
  getComputedStyle(document.querySelector('.nd-listing-box') ?? document.body);

beforeEach(async () => {
  await page.viewport(1000, 700);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

describe('the lines', () => {
  test('have two numbers, a sign and its word, and a bar for each hunk', async () => {
    const screen = await render(<One path="src/session.ts" hunks={small} />);
    await expect.element(screen.getByRole('group', { name: 'src/session.ts' })).toBeVisible();
    const numbers = rows().map((row) => {
      const side = row.querySelector('.nd-listing-side');
      return [side?.getAttribute('data-nd-old') ?? '', side?.getAttribute('data-nd-new') ?? '', signOf(row)];
    });
    expect(numbers.slice(0, 6)).toEqual([
      ['10', '10', ''],
      ['11', '', '−'],
      ['', '11', '+'],
      ['', '12', '+'],
      ['12', '13', ''],
      ['40', '', '−'],
    ]);
    const bars = [...document.querySelectorAll('.nd-listing-bar')].map((bar) => bar.textContent);
    expect(bars).toEqual(['9 unchanged lines · create()', '27 unchanged lines']);
    await expect.element(screen.getByText('No line end at the end of the file')).toBeVisible();
    await expect.element(screen.getByRole('img', { name: '2 added, 2 removed' })).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Lines' }).element().getAttribute('translate')).toBe('no');
    // Three elements for a line: the numbers and the sign are no text, so a copy does not have them.
    expect(rows()[0]?.querySelectorAll('*')).toHaveLength(2);
    expect(rows()[1]?.querySelector('.nd-listing-side')?.textContent).toBe('');
    // Without a use for it, no number is a button.
    expect(document.querySelector('.nd-listing-box button')).toBeNull();
  });

  test('mark the words that changed with a stronger ground, and give each line the color of its kind', async () => {
    await render(<One path="a" hunks={small} />);
    const words = [...document.querySelectorAll('.nd-listing-word')];
    expect(words.map((word) => word.textContent)).toEqual(['memory', 'database']);
    for (const word of words) {
      const style = getComputedStyle(word);
      expect(style.backgroundColor).not.toBe(
        getComputedStyle(word.closest('.nd-listing-line') ?? word).backgroundColor,
      );
    }
    const colors = rows()
      .slice(0, 6)
      .map((row) => getComputedStyle(row.querySelector('.nd-listing-text') ?? row).color);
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
    await render(<One path="a" wrap hunks={[{ oldStart: 99_999, newStart: 99_999, lines }]} />);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    const [plain, tab] = [...document.querySelectorAll('.nd-listing-text')].map((code) => {
      const range = document.createRange();
      range.selectNodeContents(code);
      const boxes = [...range.getClientRects()].filter((rect) => rect.width > 0);
      return { first: boxes[0]?.left ?? 0, next: boxes.at(-1)?.left ?? 0, count: boxes.length };
    });
    if (!plain || !tab) throw new Error('No line');
    expect(plain.count).toBeGreaterThan(2);
    expect(plain.next).toBeGreaterThan(plain.first + 10);
    const number = rows()[0]?.querySelector('.nd-listing-side');
    expect(number?.scrollWidth).toBeLessThanOrEqual((number?.clientWidth ?? 0) + 1);
  });

  test('a file with a value from JavaScript that does not exist is an empty one', async () => {
    const wrong = { path: 'a', hunks: undefined, state: 'wrong', status: 'wrong' };
    // @ts-expect-error -- the types do not permit this
    const screen = await render(<One {...wrong} />);
    await expect.element(screen.getByRole('group', { name: 'a' })).toBeVisible();
  });
});

const boxOf = (name: string): DOMRect =>
  document.querySelector(`.nd-listing-${name}`)?.getBoundingClientRect() ?? new DOMRect();
const countBox = (): DOMRect =>
  document.querySelector('.nd-listing-sum')?.getBoundingClientRect() ?? new DOMRect();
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
    return low ? <One {...file} size="small" aside={aside} /> : <One {...file} aside={aside} />;
  };
  test.each(['paper', 'transit'])('is one line on a phone, and the path gives way: %s', async (look) => {
    setLook(look, 'light');
    await page.viewport(390, 700);
    const screen = await render(<Head low />);
    for (const oldPath of ['', 'packages/server/src/old-name.ts']) {
      await screen.rerender(<Head low oldPath={oldPath} />);
      expect(middleOf('aside')).toBeCloseTo(countBox().top + countBox().height / 2, -1);
      expect(boxOf('head').right - boxOf('aside').right).toBeLessThan(14);
      expect(countBox().right).toBeLessThanOrEqual(boxOf('aside').left);
      // The ending of the name stays.
      const end = document.querySelector('.nd-cut-name-end')?.getBoundingClientRect() ?? new DOMRect();
      expect(countBox().left).toBeGreaterThanOrEqual(end.right + 7);
      expect(boxOf('path').width).toBeGreaterThan(80);
    }
    // Only the new name shows, but a screen reader hears both.
    expect(boxOf('to').width).toBeLessThanOrEqual(1);
    expect(document.querySelector('.nd-listing-path')?.textContent).toContain('old-name.tspackages');
    await page.viewport(1000, 700);
    expect(boxOf('from').width).toBeGreaterThan(100);
    await expect.element(screen.getByRole('group', { name: path })).toBeInTheDocument();
    await expectNoFaults();
  });

  test.each([
    ['assets/theme.css', 398, 1],
    ['packages/server/src/components/theme.css', 398, 1],
    ['packages/server/src/components/theme.css', 1200, 1],
    ['packages/server/src/session-store-user.css', 398, 2],
    ['packages/server/src/session-store-of-the-user.test.tsx', 398, 2],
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
          <One path={name} hunks={small} aside={aside} />
        </div>,
      );
      expect(countBox().top + countBox().height / 2).toBeCloseTo(middleOf('path'), -1);
      if (lines === 1) expect(middleOf('aside')).toBeCloseTo(countBox().top + countBox().height / 2, -1);
      else expect(boxOf('aside').top).toBeGreaterThanOrEqual(countBox().bottom - 1);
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
        const screen = await render(<One {...file} hunks={small} added={1204} removed={35} {...more} />);
        const [count, all] = [countBox(), boxOf('head')];
        expect(count.width).toBeGreaterThan(60);
        expect(count.right).toBeLessThanOrEqual(all.right + 0.5);
        const part = [
          ...document.querySelectorAll(
            '.nd-listing-path .nd-cut-name-end, .nd-listing-path .nd-cut-name-start',
          ),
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
    await render(<One path="a.ts" hunks={small} aside={aside} />);
    const words = document.querySelector('.nd-listing-aside .nd-choice-text');
    const name = document.querySelector('.nd-listing-path');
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
    const shown = document.querySelector<HTMLElement>('.nd-listing-path');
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
    const screen = await render(<One {...own} status="changed" />);
    expect(tagOf()).toBeNull();
    expect(boxOf('head').height).toBeLessThanOrEqual(45);
    await screen.rerender(<One {...own} status="changed" statusTag />);
    expect(tagOf()?.textContent).toBe('Changed');
    await screen.rerender(<One {...own} status="added" />);
    expect(tagOf()?.textContent).toBe('Added');
    await screen.rerender(<One {...own} status="added" statusTag={false} />);
    expect(tagOf()).toBeNull();
  });

  test('of a hunk is one low line, and its action can have an icon', async () => {
    const act = vi.fn();
    const title =
      'export function createSession(user: User, minutes: number, place: Place): Promise<Session> {';
    const hunks = [{ ...small[0], title, oldStart: 10, newStart: 10, lines: small[0]?.lines ?? [] }];
    const actions = (): readonly CodeFilesAction[] => [
      { label: 'Comment', icon: <CloseIcon />, onClick: vi.fn() },
      { label: 'Undo it', icon: <CopyIcon />, onClick: act },
    ];
    const screen = await render(<One path="a" hunks={hunks} hunkActions={actions} />);
    const button = screen.getByRole('button', { name: 'Undo it' });
    for (const width of [1000, 480, 390, 320]) {
      await page.viewport(width, 700);
      await frames(2);
      expect(boxOf('bar').height, String(width)).toBe(28);
      // The words of the actions give way before the text of the bar. The name of an action is always there.
      const words = button.element().querySelector('.nd-listing-act')?.getBoundingClientRect().width ?? 0;
      expect(words > 1, String(width)).toBe(width > 520);
      expect(button.element().getBoundingClientRect().right).toBeLessThanOrEqual(boxOf('bar').right);
      expect(boxOf('range').width, String(width)).toBeGreaterThan(160);
      await expect.element(button).toBeVisible();
    }
    await button.click();
    expect(act).toHaveBeenCalledOnce();
    await expectNoFaults();
    // A new file starts with its first line, and nothing is above it.
    const lines: DiffLine[] = [{ kind: 'added', text: 'a' }];
    await screen.rerender(<One path="a" hunks={[{ oldStart: 1, newStart: 1, lines }]} />);
    expect(document.querySelector('.nd-listing-bar')).toBeNull();
    await screen.rerender(
      <One path="a" hunks={[{ oldStart: 1, newStart: 1, lines }]} hunkActions={actions} />,
    );
    expect(document.querySelector('.nd-listing-bar')?.textContent).toContain('Line 1');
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

/** The width of a column of numbers. */
const widthOf = (element: Element, part: string): number =>
  Number.parseFloat(getComputedStyle(element, part).width) || 0;

test.each([340, 1000])(
  'number, sign and code are three columns, and the bar starts with the numbers: %s px',
  async (width) => {
    await page.viewport(width, 700);
    await render(<One path="src/session.ts" hunks={small} />);
    await frames();
    const row = rowOf("\tstore: 'memory'");
    const side = row?.querySelector('.nd-listing-side');
    if (!row || !side) throw new Error('No line');
    const { left } = side.getBoundingClientRect();
    const [old, fresh] = [width === 340 ? 0 : widthOf(side, '::before'), widthOf(side, '::after')];
    const letter = Number.parseFloat(getComputedStyle(row).fontSize) * 0.6;
    const sign = getComputedStyle(row, '::before');
    // The sign has a clear space at its two sides.
    const before = Number.parseFloat(sign.paddingLeft);
    const after = Number.parseFloat(sign.width) - before - letter;
    for (const space of [before, after]) {
      expect(space).toBeGreaterThanOrEqual(9);
      expect(space).toBeLessThanOrEqual(12);
    }
    expect(side.getBoundingClientRect().width).toBeCloseTo(old + fresh + Number.parseFloat(sign.width), 0);
    // The path starts on the edge of the box. In the box, the bar and the first number start on one line.
    const start = boxOf('box').left;
    const text = document.createRange();
    text.selectNodeContents(document.querySelector('.nd-listing-range') ?? document.body);
    expect(text.getBoundingClientRect().left - start).toBeCloseTo(13, 0);
    expect(boxOf('path').left - start).toBeCloseTo(0, 0);
    expect(left + (width === 340 ? fresh : old) - 2 * letter - start).toBeCloseTo(13, 0);
    // The two columns of numbers have a clear gap, and a phone has one column.
    if (width === 1000) expect(fresh - 2 * letter).toBeGreaterThanOrEqual(19);
  },
);

test('the two numbers stay in a panel of 480 px, and a phone has one', async () => {
  await render(<One path="src/session.ts" hunks={small} />);
  for (const [width, both] of [
    [480, true],
    [460, true],
    [390, false],
  ] as const) {
    await page.viewport(width, 700);
    await frames();
    const [line, removed] = rows().map((row) => row.querySelector('.nd-listing-side'));
    if (!line || !removed) throw new Error('No line');
    expect(getComputedStyle(line, '::before').content, String(width)).toBe(both ? '"10"' : 'none');
    expect(getComputedStyle(line, '::after').content).toBe('"10"');
    // A removed line always has its old number.
    expect(getComputedStyle(removed, both ? '::before' : '::after').content).toBe('"11"');
  }
});

const longAction = (): readonly CodeFilesAction[] => [{ label: 'A long button', onClick: vi.fn() }];

test.each(['paper', 'transit'])(
  'it is a well alone, and in a panel it has only its lines: %s',
  async (look) => {
    setLook(look, 'light');
    const screen = await render(<One path="a" hunks={small} />);
    expect(styleOfBox().backgroundColor).toBe(look === 'paper' ? 'rgb(234, 231, 224)' : 'rgb(243, 245, 243)');
    expect(styleOfBox().borderTopLeftRadius).not.toBe('0px');
    await screen.rerender(<One path="a" hunks={small} variant="plain" />);
    expect([
      styleOfBox().backgroundColor,
      styleOfBox().borderTopLeftRadius,
      styleOfBox().borderTopWidth,
    ]).toEqual(['rgba(0, 0, 0, 0)', '0px', '0px']);
    // There is no card, so the head keeps its space to the edge of the panel.
    expect(boxOf('path').left - boxOf('box').left).toBeCloseTo(12, 0);
    await expectNoFaults();
  },
);

test.each([{}, { size: 'small' as const }])(
  'the head is a heading on the page, and the card starts below it: %o',
  async (own) => {
    await page.viewport(800, 700);
    const aside = <Checkbox>Read</Checkbox>;
    const screen = await render(
      <One path="a" {...own} hunks={small} aside={aside} hunkActions={longAction} />,
    );
    const head = getComputedStyle(document.querySelector('.nd-listing-head') ?? document.body);
    // It stays in view while the lines scroll below it, so it has the closed ground of the page. In a text, it has none.
    const view = getComputedStyle(document.querySelector('.nd-listing') ?? document.body);
    expect([head.backgroundColor, head.borderBottomWidth]).toEqual([view.backgroundColor, '0px']);
    expect(view.backgroundColor === 'rgba(0, 0, 0, 0)').toBe('size' in own);
    expect(boxOf('box').top).toBe(boxOf('head').bottom);
    // Between them is only the line of the card.
    expect(boxOf('bar').top).toBe(boxOf('box').top + 1);
    expect(boxOf('box').right - boxOf('aside').right).toBeCloseTo(0, 0);
    // A folded file is only its head.
    await screen.rerender(<One path="a" {...own} hunks={small} viewed aside={aside} />);
    expect(boxOf('box').height).toBe(0);
    expect(document.querySelector('.nd-listing')?.getBoundingClientRect().height).toBe(boxOf('head').height);
    // A fault without lines is one box, and not a box in a box.
    await screen.rerender(<One path="a" {...own} state="failed" />);
    expect(styleOfBox().backgroundColor).toBe('rgba(0, 0, 0, 0)');
    expect(document.querySelector('.nd-listing-note')?.getBoundingClientRect().width).toBe(
      boxOf('box').width,
    );
    await screen.rerender(<One path="a" {...own} state="binary" />);
    expect(boxOf('box').height).toBeGreaterThan(30);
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
          <One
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
      const last = document.querySelector('.nd-listing-aside > :last-child');
      const mark = last?.querySelector('.nd-icon');
      const words = document.createRange();
      words.selectNodeContents(last?.querySelector('.nd-choice-text') ?? last ?? document.body);
      const isQuiet = last?.getAttribute('data-variant') === 'quiet';
      const seen = mark
        ? mark.getBoundingClientRect()
        : (last?.matches('.nd-button') && !isQuiet ? last : words).getBoundingClientRect();
      const card = boxOf('box');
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
    await render(<One path="a" hunks={small} />);
    for (const row of rows()) {
      const kind = row.getAttribute('data-nd-kind');
      if (kind === 'no-newline') continue;
      const number = getComputedStyle(row.querySelector('.nd-listing-side') ?? row).color;
      const sign = getComputedStyle(row, '::before').color;
      expect(number === sign, String(kind)).toBe(kind === 'added' || kind === 'removed');
    }
  },
);

const weightOf = (selector: string): string =>
  getComputedStyle(document.querySelector(`.nd-listing-path ${selector}`) ?? document.body).fontWeight;

test('the card is in one line with the other parts of the page, if the application says so', async () => {
  const files = [{ path: 'a.ts', hunks: small }];
  const show = (own: Pick<CodeFilesProps, 'flush'>): ReactElement => (
    <div className="test-room">
      <p>Words</p>
      <CodeFiles label="Changes" files={files} {...own} />
    </div>
  );
  const screen = await render(show({}));
  const words = screen.getByText('Words').element().getBoundingClientRect();
  expect(boxOf('box').left - words.left).toBe(16);
  await screen.rerender(show({ flush: true }));
  expect([boxOf('box').left, boxOf('box').right]).toEqual([words.left, words.right]);
});

test('the folder is light and the name is strong, in each form of the path', async () => {
  const path = 'packages/server/src/components/session-store.ts';
  for (const width of [1000, 340])
    for (const own of [{}, { size: 'small' as const }, { oldPath: 'src/old.ts' }]) {
      await page.viewport(width, 700);
      const screen = await render(<One path={path} {...own} hunks={small} />);
      expect(weightOf(':is(.nd-cut-name-folder, .nd-full-name-folder)')).toBe('400');
      expect(weightOf(':is(.nd-cut-name-start, .nd-full-name-end, .nd-full-name-folder + *)')).toBe('600');
      await screen.unmount();
    }
});

/** The first column of pixels of the path that is not the ground. */
async function firstPixel(): Promise<number> {
  const element = document.querySelector('.nd-listing-names');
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
        <One path={path} {...own} hunks={small} />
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
    const element = document.querySelector('.nd-listing-names') ?? document.body;
    const complete = await page.screenshot({ element, save: false });
    mark?.remove();
    expect(await page.screenshot({ element, save: false })).toBe(complete);
  },
  30_000,
);

test('the card has a quiet line around it, also beside a changed line', async () => {
  await render(<One path="a" hunks={small} />);
  const { borderLeftWidth, borderLeftColor } = styleOfBox();
  expect(borderLeftWidth).toBe('1px');
  expect(borderLeftColor).not.toBe('rgba(0, 0, 0, 0)');
  // The ground of the line starts beside it.
  expect((rows()[1]?.getBoundingClientRect().left ?? 0) - boxOf('box').left).toBeCloseTo(1, 1);
});

test.each(['paper', 'transit'])('the note at the end starts below the code: %s', async (look) => {
  setLook(look, 'light');
  for (const width of [1000, 390]) {
    await page.viewport(width, 700);
    const screen = await render(<One path="src/session.ts" hunks={small} />);
    const code = document.createRange();
    code.selectNodeContents(rowOf('end();')?.querySelector('.nd-listing-text') ?? document.body);
    const note = document.querySelector('.nd-listing-remark');
    expect(note?.textContent).toBe('No line end at the end of the file');
    expect(note?.getBoundingClientRect().left).toBeCloseTo(code.getBoundingClientRect().left, 0);
    await screen.unmount();
  }
});

describe('the states', () => {
  test.each([
    ['binary', 'This file is not a text, so there are no lines to show.'],
    ['unchanged', 'The text did not change.'],
    ['whitespace', 'Only white space changed.'],
  ] as const)('%s', async (state, text) => {
    const screen = await render(<One path="a" state={state} />);
    await expect.element(screen.getByText(text)).toBeVisible();
    await screen.rerender(<One path="a" state={state} message="Something else" />);
    await expect.element(screen.getByText('Something else')).toBeVisible();
    await expectNoFaults();
  });

  test('a load has a place for the lines, and a refresh keeps the last ones', async () => {
    const screen = await render(<One path="a" state="loading" />);
    const file = screen.getByRole('group', { name: 'a' });
    await expect.element(file).toHaveAttribute('aria-busy', 'true');
    expect(document.querySelector('.nd-skeleton')).not.toBeNull();
    await screen.rerender(<One path="a" hunks={small} />);
    const first = rows()[0];
    await screen.rerender(<One path="a" state="loading" hunks={small} />);
    expect(rows()[0]).toBe(first);
    expect(document.querySelector('.nd-skeleton')).toBeNull();
    await expect.element(screen.getByRole('img', { name: 'Loading…' })).toBeVisible();
    const retry = vi.fn<(path: string) => void>();
    await screen.rerender(
      <One path="a" state="failed" hunks={small} message="No connection." onNeedLines={retry} />,
    );
    expect(rows()[0]).toBe(first);
    await expect.element(screen.getByRole('alert')).toHaveTextContent('No connection. Try again');
    await screen.getByRole('button', { name: 'Try again' }).click();
    expect(retry).toHaveBeenCalledExactlyOnceWith('a');
    await expectNoFaults();
  });

  test('a diff that is cut says so before the lines and after them', async () => {
    const screen = await render(<One path="a" state="cut" hunks={small} added={9000} removed={1} />);
    await expect.element(screen.getByText(/^This diff is too large/)).toBeVisible();
    await expect.element(screen.getByText(/^The diff continues/)).toBeVisible();
    await expect.element(screen.getByRole('img', { name: '9,000 added, 1 removed' })).toBeVisible();
  });
});

describe('the bar of a hunk', () => {
  test('has buttons: one is busy, and the others say why they are off', async () => {
    const press = vi.fn<(start: number) => void>();
    const actions =
      (busy: number): NonNullable<CodeFilesProps['hunkActions']> =>
      ({ oldStart }) => [
        {
          label: 'Revert',
          onClick: () => press(oldStart),
          busy: busy === oldStart,
          ...(busy > 0 && busy !== oldStart && { offReason: 'Another part is being reverted' }),
        },
      ];
    const screen = await render(<One path="src/session.ts" hunks={small} hunkActions={actions(0)} />);
    const buttons = screen.getByRole('button', { name: 'Revert' });
    await buttons.nth(1).click();
    expect(press).toHaveBeenCalledExactlyOnceWith(40);
    await screen.rerender(<One path="src/session.ts" hunks={small} hunkActions={actions(40)} />);
    await expect.element(buttons.nth(1)).toHaveAttribute('aria-busy', 'true');
    await expect.element(buttons.nth(1)).toHaveFocus();
    await userEvent.hover(buttons.nth(0));
    await expect.element(screen.getByRole('tooltip')).toHaveTextContent('Another part is being reverted');
    await expectNoFaults();
  });
});

const undoAndStage = (): readonly CodeFilesAction[] => [
  { label: 'Undo this part', icon: <CloseIcon />, onClick: vi.fn() },
  { label: 'Stage', onClick: vi.fn() },
];
const undo = (): readonly CodeFilesAction[] => [{ label: 'Undo', onClick: vi.fn() }];
const elementsIn = (name: string): number =>
  document.querySelector(`.nd-listing-${name}`)?.querySelectorAll('*').length ?? 99;

test('the title of a hunk has the room of the words of its actions on a phone', async () => {
  await page.viewport(390, 700);
  const title = 'function part0';
  const [first] = small;
  await render(<One path="a" hunks={first ? [{ ...first, title }] : []} hunkActions={undoAndStage} />);
  const range = document.querySelector('.nd-listing-range');
  expect(range?.textContent).toBe('9 unchanged lines · function part0');
  expect(range?.scrollWidth).toBeLessThanOrEqual(range?.clientWidth ?? 0);
  await expect.element(page.getByRole('button', { name: 'Undo this part' })).toBeVisible();
});

test('a head and the bar of a hunk have few elements', async () => {
  await render(
    <One
      path="packages/server/session-store.test.tsx"
      hunks={small}
      added={12}
      removed={3}
      hunkActions={undo}
    />,
  );
  expect(elementsIn('head')).toBeLessThanOrEqual(11);
  expect(elementsIn('bar')).toBeLessThanOrEqual(3);
  const sum = document.querySelector('.nd-listing-sum') ?? document.body;
  expect([getComputedStyle(sum, '::before').content, getComputedStyle(sum, '::after').content]).toEqual([
    '"+12"',
    '"−3"',
  ]);
});

const ground = (element: Element | null | undefined): string =>
  getComputedStyle(element ?? document.body).backgroundColor;
const viewedBox = ({ path }: CodeFile): ReactElement => (
  <Checkbox aria-label={`Viewed ${path}`}>Viewed</Checkbox>
);
const saidRemark = (): ReactElement => (
  <LineRemark text="Why?" detail="Not sent yet" onRemove={() => undefined} />
);
const heads = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-listing-head')];
const leftOf = (element: Element | null | undefined): number => element?.getBoundingClientRect().left ?? -1;
/** Where the first letter of an element is. */
const lettersOf = (element: Element | null | undefined): DOMRect => {
  const range = document.createRange();
  if (element) range.selectNodeContents(element);
  return range.getBoundingClientRect();
};

const weight = (head: HTMLElement | undefined): string =>
  getComputedStyle(head?.querySelector('.nd-listing-own') ?? document.body).fontWeight;

describe('a sheet, for a panel with many files', () => {
  const files: CodeFile[] = [
    { path: 'assets/theme.css', hunks: small },
    { path: 'content/posts/2026-05-coastal-paths.md', hunks: small, viewed: true },
    { path: 'new.ts', oldPath: 'old.ts', status: 'renamed', hunks: small },
  ];
  const sheet = (
    <CodeFiles
      label="Changes"
      variant="sheet"
      files={files}
      aside={viewedBox}
      hunkActions={() => [{ label: 'Comment', onClick: () => undefined }]}
      places={[{ id: 'a', path: 'assets/theme.css', side: 'new', line: 11 }]}
      renderPlace={saidRemark}
      reverted={[{ id: 'b', path: 'assets/theme.css', line: 60, added: 2, removed: 2 }]}
      onUndoRevert={() => undefined}
    />
  );
  test.runIf(navigator.userAgent.includes('Chrome'))(
    'a finger has the complete last button, also at the edge of the window',
    async () => {
      await page.viewport(390, 800);
      await finger(true);
      document.body.style.padding = '0';
      try {
        await render(
          <CodeFiles
            label="Changes"
            variant="sheet"
            files={files}
            aside={({ path }) => (
              <IconButton variant="quiet" size="small" label={`More for ${path}`}>
                <MoreIcon />
              </IconButton>
            )}
          />,
        );
        expect(smallControls()).toEqual([]);
        const more = page.getByRole('button', { name: 'More for assets/theme.css' }).element();
        expect(innerWidth - more.getBoundingClientRect().right).toBeGreaterThanOrEqual(8);
      } finally {
        await finger(false);
      }
    },
  );

  test('has a bar for each file: the name, its folder, and the counts at the end', async () => {
    await page.viewport(600, 900);
    await render(sheet);
    const [one, two, three] = heads();
    expect(heads().map(({ offsetHeight }) => offsetHeight)).toEqual([32, 32, 32]);
    // The bars have the ground around the view, and the code has the lightest one.
    expect(ground(one)).not.toBe(ground(document.querySelector('.nd-listing')));
    const parts = ['.nd-icon', '.nd-listing-own', '.nd-listing-folder', '.nd-listing-sum', '.nd-choice'];
    const places = parts.map((name) => leftOf(one?.querySelector(name)));
    expect(places).toEqual(places.toSorted((a, b) => a - b));
    // A file that a person looked at is folded, and its name is quiet.
    expect([weight(one), weight(two)]).toEqual(['600', '400']);
    expect(three?.querySelector('.nd-listing-status')?.textContent).toBe('Renamed');
    await userEvent.click(page.getByRole('button', { name: 'assets/theme.css' }));
    await expect
      .element(page.getByRole('button', { name: 'assets/theme.css' }))
      .toHaveAttribute('aria-expanded', 'false');
  });

  test('the press area of a small button at the end of a bar does not make the view wider', async () => {
    await page.viewport(600, 900);
    await render(
      <CodeFiles
        label="Changes"
        variant="sheet"
        files={files}
        aside={() => (
          <IconButton size="small" label="More">
            <MoreIcon />
          </IconButton>
        )}
      />,
    );
    await expect.element(page.getByRole('button', { name: 'More' }).first()).toBeVisible();
    const view = document.querySelector('.nd-listing');
    expect(view?.scrollWidth).toBe(view?.clientWidth);
  });

  test('a line has one number, and the words of a bar and of a remark start where the code starts', async () => {
    await page.viewport(600, 900);
    await render(sheet);
    const code = lettersOf(rowOf('const session')?.querySelector('.nd-listing-text')).left;
    expect(lettersOf(document.querySelector('.nd-listing-range')).left).toBeCloseTo(code, 0);
    expect(lettersOf(document.querySelector('.nd-remark-text')).left).toBeCloseTo(code, 0);
    expect(lettersOf(page.getByText('You reverted this part').element()).left).toBeCloseTo(code, 0);
    const shown = (text: string): string[] => {
      const side = rowOf(text)?.querySelector('.nd-listing-side');
      return side ? ['::before', '::after'].map((part) => getComputedStyle(side, part).content) : [];
    };
    expect(shown("\tstore: 'memory'")).toEqual(['none', '"11"']);
    expect(shown("\tstore: 'database'")).toEqual(['none', '"11"']);
    // The calculation has the same numbers as the CSS, so a line that has room does not get a bar.
    expect(document.querySelector('[data-nd-mode="side"]')).toBeNull();
  });

  test('has two lines in a head on a phone, and a path keeps its order from right to left', async () => {
    await page.viewport(390, 900);
    document.documentElement.dir = 'rtl';
    await render(sheet);
    await expect.poll(() => heads()[0]?.offsetHeight).toBe(48);
    const [own, folder] = ['own', 'folder'].map((name) =>
      heads()[1]?.querySelector(`.nd-listing-${name}`)?.getBoundingClientRect(),
    );
    expect(folder?.top).toBeGreaterThanOrEqual((own?.bottom ?? 0) - 2);
    const [start, end] = ['start', 'end'].map((name) =>
      heads()[1]?.querySelector(`.nd-cut-name-${name}`)?.getBoundingClientRect(),
    );
    expect(start?.right).toBeLessThanOrEqual((end?.left ?? 0) + 1);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  });
});

const partOf = (head: HTMLElement, selector: string): DOMRect =>
  (head.querySelector(selector) ?? document.body).getBoundingClientRect();
/** The words beside the box are in the line that a person sees. */
const hasWords = (head: HTMLElement): boolean =>
  partOf(head, '.nd-choice-text').top < partOf(head, '.nd-choice').bottom;
/** The head of the second file cuts this text. */
const cuts = (selector: string): boolean => {
  const element = heads()[1]?.querySelector(selector);
  return element ? element.scrollWidth > element.clientWidth + 1 : false;
};
const isChromium = server.browser === 'chromium';

describe('the head of a sheet in a narrow place', () => {
  const files: CodeFile[] = [
    { path: 'internal/terminal/session/replay/redraw.go', hunks: small, added: 128, removed: 46 },
    { path: 'content/posts/2026/05/2026-05-coastal-paths-of-the-north.md', hunks: small, viewed: true },
    { path: 'src/new.ts', oldPath: 'src/a/long/folder/of/the/old/name.ts', status: 'renamed', hunks: small },
  ];
  const labels = ['Generated', 'Not committed'];
  const show = async (count: number): Promise<void> => {
    await render(
      <CodeFiles
        label="Changes"
        variant="sheet"
        files={files}
        aside={(file) => (
          <>
            {labels.slice(0, count).map((label) => (
              <Tag key={label}>{label}</Tag>
            ))}
            {viewedBox(file)}
            <IconButton size="small" label="Actions">
              <MoreIcon />
            </IconButton>
          </>
        )}
      />,
    );
  };
  afterEach(() => (isChromium ? finger(false) : undefined));

  /** Only Chromium can act as a phone here. */
  const cases = [false, true]
    .filter((isTouch) => !isTouch || isChromium)
    .flatMap((isTouch) => [0, 1, 2].map((count) => ({ count, isTouch })));
  test.each(cases)(
    'keeps the box and the button in view with $count labels, touch: $isTouch',
    async ({ count, isTouch }) => {
      if (isTouch) await finger(true);
      document.body.style.padding = '';
      await page.viewport(560, 900);
      await show(count);
      for (let width = 560; width >= 340; width -= 20) {
        await page.viewport(width, 900);
        await frames(3);
        for (const head of heads()) {
          const [all, box, more] = [
            head.getBoundingClientRect(),
            partOf(head, '.nd-box'),
            partOf(head, '.nd-icon-button'),
          ];
          const at = `${String(width)} px, ${head.textContent}`;
          expect(more.right, at).toBeLessThanOrEqual(all.right);
          expect(box.right, at).toBeLessThanOrEqual(more.left);
          expect(box.left - partOf(head, '.nd-listing-sum').right, at).toBeGreaterThanOrEqual(8);
          // One line, and "Viewed" is in one piece or not there.
          expect(Math.abs(box.top + box.height / 2 - more.top - more.height / 2), at).toBeLessThan(2);
          expect(partOf(head, '.nd-choice-text').height, at).toBeLessThan(26);
          expect(partOf(head, '.nd-listing-own').width, at).toBeGreaterThan(40);
          for (const label of head.querySelectorAll('.nd-tag')) {
            const own = label.getBoundingClientRect();
            expect(own.right, at).toBeLessThanOrEqual(all.right);
            expect(own.top, at).toBeGreaterThanOrEqual(box.bottom);
            expect(own.bottom, at).toBeLessThanOrEqual(all.bottom);
          }
          // On a phone, the old name of a file is the third line.
          const most =
            width < 416 && head.querySelector('.nd-listing-from') ? 56 : isTouch || width < 416 ? 49 : 32;
          expect(all.height, at).toBeLessThanOrEqual(count > 0 ? 76 : most);
        }
      }
      await expect.element(page.getByRole('checkbox', { name: 'Viewed src/new.ts' })).toBeInTheDocument();
      if (isTouch) expect(smallControls('.nd-listing-fold')).toEqual([]);
      else await expectNoFaults();
    },
  );

  test('keeps all buttons in view with letters of 200 %', async () => {
    document.documentElement.style.fontSize = '200%';
    try {
      await page.viewport(340, 900);
      await render(
        <CodeFiles
          label="Changes"
          variant="sheet"
          files={files}
          hunkActions={() => ['Comment', 'Revert'].map((label) => ({ label, onClick: vi.fn() }))}
          aside={(file) => (
            <>
              {viewedBox(file)}
              <IconButton size="small" label="Actions">
                <MoreIcon />
              </IconButton>
            </>
          )}
        />,
      );
      await frames();
      for (const head of heads()) {
        const { right } = head.getBoundingClientRect();
        const [own, sum] = ['name', 'sum'].map((name) => partOf(head, `.nd-listing-${name}`));
        const controls = ['.nd-box', '.nd-icon-button'].map((name) => partOf(head, name));
        expect(own?.width).toBeGreaterThan(200);
        expect(controls[1]?.right).toBeLessThanOrEqual(right);
        // At the end, also if a status and the counts take the line.
        expect(right - (controls[1]?.right ?? 0)).toBeLessThan(32);
        const isBelow = (controls[1]?.top ?? 0) >= (controls[0]?.bottom ?? Infinity);
        expect(isBelow || (controls[0]?.right ?? Infinity) <= (controls[1]?.left ?? 0)).toBe(true);
        expect(controls[0]?.top).toBeGreaterThanOrEqual(own?.bottom ?? Infinity);
        if (head.querySelector('.nd-listing-sum')) expect(sum?.top).toBeGreaterThan(own?.bottom ?? Infinity);
      }
      const bars = [...document.querySelectorAll<HTMLElement>('.nd-listing-bar')];
      expect(bars.length).toBeGreaterThan(1);
      for (const bar of bars) {
        const all = bar.getBoundingClientRect();
        const buttons = [...bar.querySelectorAll('button')].map((each) => each.getBoundingClientRect());
        expect(buttons).toHaveLength(2);
        for (const { left, right, bottom } of buttons) {
          expect(left).toBeGreaterThanOrEqual(all.left);
          expect(right).toBeLessThanOrEqual(all.right);
          expect(bottom).toBeLessThanOrEqual(all.bottom);
        }
      }
      await expectNoFaults();
    } finally {
      document.documentElement.style.fontSize = '';
    }
  });

  test('lets the folder give way, then the word beside the box, and then the name', async () => {
    await page.viewport(900, 900);
    await show(0);
    await frames();
    const seen: string[] = [];
    for (let width = 900; width >= 420; width -= 10) {
      await page.viewport(width, 900);
      await frames(2);
      const [, head] = heads();
      const now = [
        cuts('.nd-listing-folder') && 'folder',
        head && !hasWords(head) && 'word',
        cuts('.nd-cut-name-start') && 'name',
      ]
        .filter(Boolean)
        .join(' ');
      if (seen.at(-1) !== now) seen.push(now);
    }
    expect(['', 'folder', 'folder word', 'folder word name'].slice(0, seen.length)).toEqual(seen);
    expect(seen.length).toBeGreaterThan(3);
  });
});
