import './focus.ts';
import './rooms.css';
import { StrictMode, useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CodeView, type CodeMark, type CodeRange, type CodeViewProps } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

/** Each fifth line is long, so it wraps. */
const long = (count: number): string[] =>
  Array.from(
    { length: count },
    (_, at) => `line ${String(at + 1)} end${at % 5 === 0 ? ' many words'.repeat(30) : ''}`,
  );
/** The height of a line */
const high = 22;
const files = { small: long(20), short: long(400), middle: long(3000), large: long(50_000) };
/** With all lines in the page, and with only the ones near the screen. */
const both = ['middle', 'large'] as const;

const view = (): HTMLElement => {
  const element = document.querySelector<HTMLElement>('.nd-code-view-box');
  if (!element) throw new Error('No lines');
  return element;
};
const rows = (): HTMLElement[] => [
  ...document.querySelectorAll<HTMLElement>('.nd-code-view-line[data-nd-line]'),
];
const rowOf = (line: number): HTMLElement | null =>
  document.querySelector<HTMLElement>(`.nd-code-view-line[data-nd-line="${String(line)}"]`);
const textOf = (line: number): Element | null => rowOf(line)?.querySelector('[data-nd-text]') ?? null;
/** Where a line starts, from the upper edge of the box. */
const topOf = (line: number): number =>
  (rowOf(line)?.getBoundingClientRect().top ?? Number.NaN) - view().getBoundingClientRect().top;
const frames = async (count = 4): Promise<void> => {
  for (let at = 0; at < count; at++) await new Promise((done) => requestAnimationFrame(done));
};
/** The first line on the screen, and where it starts. */
const firstLine = (): [number, number] => {
  const edge = view().getBoundingClientRect().top;
  const row = rows().find((each) => each.getBoundingClientRect().bottom > edge + 1);
  const line = Number(row?.dataset['ndLine']);
  return [line, topOf(line)];
};
/** No empty place is on the screen. */
const isFull = (): boolean => {
  const box = view().getBoundingClientRect();
  return [...document.querySelectorAll('.nd-code-view-gap')].every((gap) => {
    const { top, bottom } = gap.getBoundingClientRect();
    return bottom <= box.top + 1 || top >= box.top + view().clientHeight - 1;
  });
};
/** The lines on the screen with a light. A line far away can still have the one from before. */
const lit = (): number[] =>
  rows()
    .filter((row) => 'ndFlash' in row.dataset)
    .map((row) => Number(row.dataset['ndLine']))
    .filter((line) => topOf(line) > -30 && topOf(line) < view().clientHeight);

type GoneProps = Partial<
  Pick<CodeViewProps, 'wrap' | 'added'> & { size: keyof typeof files; line: CodeRange }
> &
  (
    | { selected: null; onSelectedChange: (next: readonly [number, number] | null) => void }
    | { selected?: never; onSelectedChange?: never }
  );

type Own = Partial<Pick<CodeViewProps, 'wrap' | 'added' | 'removed'>> & { code?: string | readonly string[] };

function File({ code = files.small, ...rest }: Own): ReactElement {
  return <CodeView label="src/a.ts" className="test-box" code={code} {...rest} />;
}

/** An application that keeps the selected lines. */
function Selectable({
  code = files.middle,
  onChange,
}: {
  code?: readonly string[];
  onChange?: (selected: readonly [number, number] | null) => void;
}): ReactElement {
  const [selected, setSelected] = useState<CodeRange | null>(null);
  return (
    <CodeView
      label="src/a.ts"
      className="test-box"
      code={code}
      selected={selected}
      onSelectedChange={(next) => {
        setSelected(next);
        onChange?.(next);
      }}
    />
  );
}

const Jump = ({
  code = files.large,
  line,
  jump = 0,
  wrap = false,
}: {
  code?: readonly string[];
  line?: CodeRange;
  jump?: number;
  wrap?: boolean;
}) => <CodeView label="a" className="test-box" code={code} line={line} jump={jump} wrap={wrap} />;

/** How far the middle of a line is from the middle of the box. */
const fromMiddle = (line: number): number => {
  const row = rowOf(line)?.getBoundingClientRect() ?? new DOMRect(0, 1e6);
  const box = view().getBoundingClientRect();
  return Math.abs(row.top + row.height / 2 - (box.top + view().clientHeight / 2));
};

const press = (line: number, options = {}): void => {
  const button = rowOf(line)?.querySelector('button');
  button?.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, ...options }));
  button?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ...options }));
};

const copyOf = (): string | undefined => {
  const data = new DataTransfer();
  const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true });
  // Firefox ignores the data of an event that a script makes.
  Object.defineProperty(event, 'clipboardData', { value: data });
  view().dispatchEvent(event);
  return event.defaultPrevented ? data.getData('text/plain') : undefined;
};

const html = (line: number): string =>
  ['<span class="hljs-keyword">const</span> a = 1;', 'b &lt; c', '<b>plain</b>'][line - 1] ?? '';

const texts = (name: string): string[] =>
  [...(CSS.highlights.get(name) ?? [])].map(String).toSorted((a, b) => Number(a) - Number(b));

const old = (count: number, name = 'old'): string[] =>
  Array.from({ length: count }, (_, at) => `${name} ${String(at + 1)}`);
const buttonOf = (place: number): HTMLButtonElement | null =>
  document.querySelector(`[data-nd-gone="${String(place)}"]`);
const pressGone = async (place: number): Promise<void> => {
  buttonOf(place)?.click();
  await frames(3);
};
const Gone = ({ size = 'short', wrap = false, line, ...rest }: GoneProps): ReactElement => {
  const code = files[size];
  const gone = [
    { before: 12, lines: old(3) },
    { before: 1, lines: old(1, 'first') },
    { before: 12, lines: ['one more, and so long that it needs some rows with a wrap '.repeat(6)] },
    { before: 250, lines: old(40, 'many') },
    { before: code.length, lines: old(2, 'near the end') },
    { before: code.length + 1, lines: old(2, 'end') },
  ];
  return (
    <CodeView label="a" className="test-box" code={code} gone={gone} wrap={wrap} line={line} {...rest} />
  );
};
/** The texts of the old lines that come directly before a line. */
const oldBefore = (line: number): string[] => {
  const found: string[] = [];
  for (
    let row = rowOf(line)?.previousElementSibling;
    row?.matches('[data-nd-old]');
    row = row.previousElementSibling
  )
    found.unshift(row.querySelector('.nd-code-view-text')?.textContent ?? '');
  return found;
};

const chipOf = (): DOMRect =>
  document.querySelector('[data-nd-gone="2"]')?.getBoundingClientRect() ?? new DOMRect();

const styleOfView = (): CSSStyleDeclaration =>
  getComputedStyle(document.querySelector('.nd-code-view') ?? document.body);

beforeEach(async () => {
  await page.viewport(1000, 700);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
  document.getSelection()?.removeAllRanges();
  vi.restoreAllMocks();
});

/** The space above the first line. It scrolls with the lines, and there is as much below the last one. */
const space = 6;

describe('the lines', () => {
  test('have numbers, a sign for a change and its word', async () => {
    const screen = await render(<File added={[[2, 3]]} removed={[5]} />);
    await expect.element(screen.getByRole('region', { name: 'src/a.ts' })).toBeInTheDocument();
    const signs = rows()
      .slice(0, 5)
      .map((row) => row.querySelector('.nd-code-view-sign'));
    expect(signs.map((sign) => sign?.getAttribute('data-nd-word') ?? '')).toEqual([
      '',
      'added',
      'added',
      '',
      'removed',
    ]);
    const drawn = signs.map((sign) => (sign ? getComputedStyle(sign, '::before').content : undefined));
    expect(drawn).toEqual([undefined, '"+"', '"+"', undefined, '"−"']);
    expect(rows().map((row) => row.querySelector('[data-nd-n]')?.getAttribute('data-nd-n'))).toEqual(
      files.small.map((_, at) => String(at + 1)),
    );
    // No line has a number or a sign in its text.
    expect(textOf(2)?.textContent).toBe('line 2 end');
    await expectNoFaults();
  });

  test.each([false, true])(
    'of a large file are in the page only near the screen, with wrap: %s',
    async (wrap) => {
      await render(<File code={files.large} wrap={wrap} />);
      await frames();
      const total = view().scrollHeight;
      // Without `wrap`, it is the exact height from the start.
      if (!wrap) expect(total).toBe(50_000 * high + 2 * space);
      else expect(total).toBeGreaterThan(60_000 * high);
      expect(rows().length).toBeLessThanOrEqual(120);
      for (const part of [0.1, 0.5, 0.93, 1, 0.3, 0]) {
        view().scrollTop = view().scrollHeight * part;
        await frames();
        expect(isFull(), String(part)).toBe(true);
        expect(rows().length).toBeLessThanOrEqual(120);
        expect(view().getAttribute('aria-rowcount')).toBe('50000');
      }
      expect(firstLine()).toEqual([1, space]);
    },
  );

  test('keep their numbers at the left while the code scrolls to the side', async () => {
    await render(<File code={files.middle} added={[1]} />);
    await frames();
    const width = view().scrollWidth;
    expect(width).toBeGreaterThan(1500);
    view().scrollLeft = 600;
    await frames();
    const side = rowOf(1)?.querySelector('.nd-code-view-side');
    const box = view().getBoundingClientRect();
    expect(side?.getBoundingClientRect().left).toBeCloseTo(box.left, 0);
    // The code goes below the numbers, and does not shine through.
    const number = rowOf(2)?.querySelector('.nd-code-view-side')?.getBoundingClientRect();
    const hit = document.elementFromPoint((number?.left ?? 0) + 10, (number?.top ?? 0) + 10);
    expect(hit?.closest('.nd-code-view-side')).not.toBeNull();
    expect(getComputedStyle(side ?? view()).backgroundColor).toMatch(/^rgb\(/);
    // The room to the side does not change with the lines on the screen.
    view().scrollTop = 20 * high;
    await frames();
    expect(view().scrollWidth).toBe(width);
    // Not wider than the longest line with its 12 px of space
    const text = document.createRange();
    text.selectNodeContents(textOf(16) ?? view());
    const end = text.getBoundingClientRect().right - box.left + view().scrollLeft;
    expect(width - end).toBeGreaterThan(8);
    expect(width - end).toBeLessThan(32);
    // The color of a line goes to the end.
    expect(rowOf(20)?.getBoundingClientRect().width).toBeGreaterThanOrEqual(width - 1);
  });

  test('with `wrap`, nothing scrolls to the side', async () => {
    await render(<File code={files.middle} wrap />);
    await frames();
    expect(view().scrollWidth).toBe(view().clientWidth);
    expect(rowOf(1)?.getBoundingClientRect().height).toBeGreaterThanOrEqual(60);
    // The number stands at the first row.
    const number = rowOf(1)?.querySelector('[data-nd-n]')?.getBoundingClientRect();
    expect(number?.top).toBeCloseTo(rowOf(1)?.getBoundingClientRect().top ?? 0, 0);
  });

  test('of many letters do not stop the page', async () => {
    const letters = 'abcdefghi '.repeat(10_000);
    for (const wrap of [false, true]) {
      const start = performance.now();
      const screen = await render(<File code={['a', letters, `${letters}${letters}`, 'b']} wrap={wrap} />);
      expect(view().scrollHeight).toBeGreaterThan(80);
      await frames();
      expect(performance.now() - start).toBeLessThan(3000);
      expect(textOf(2)?.textContent).toHaveLength(100_000);
      expect(textOf(3)?.textContent).toHaveLength(100_000);
      expect(rowOf(3)?.textContent).toContain('100,000 more letters');
      await screen.unmount();
    }
  });
});

describe('the find function of the browser', () => {
  test('sees all lines of a file with up to 5,000 lines, and the browser skips the far ones', async () => {
    const screen = await render(<File code={long(5000)} />);
    await frames();
    expect(rows()).toHaveLength(5000);
    const groups = [...document.querySelectorAll('.nd-code-view-group')];
    const drawn = groups.filter((group) =>
      group.firstElementChild?.checkVisibility({ contentVisibilityAuto: true }),
    );
    expect(drawn.length).toBeLessThan(8);
    await screen.rerender(<File code={long(5001)} />);
    expect(rows().length).toBeLessThanOrEqual(120);
    // Few lines, but very many letters
    await screen.rerender(<File code={Array.from({ length: 4500 }, () => 'x'.repeat(100))} />);
    expect(rows().length).toBeLessThanOrEqual(120);
  });

  test.each([false, true])(
    'goes to its text, and the text stays marked there, with wrap: %s',
    async (wrap) => {
      await render(<File code={files.middle} wrap={wrap} />);
      await frames();
      const find: unknown = Reflect.get(window, 'find');
      if (typeof find !== 'function') throw new Error('This browser cannot find a text');
      expect(find.call(window, 'line 2346 end')).toBe(true);
      const selection = document.getSelection();
      const [node, row] = [selection?.anchorNode, rowOf(2346)];
      expect(row?.contains(node ?? null)).toBe(true);
      // The find function of the browser scrolls to it. This one does not do it in each browser.
      row?.scrollIntoView({ block: 'center' });
      const top = topOf(2346);
      expect(top).toBeGreaterThan(200);
      await frames(8);
      expect(Math.abs(topOf(2346) - top)).toBeLessThan(2);
      expect(document.getSelection()?.anchorNode).toBe(node);
      expect(String(document.getSelection())).toBe('line 2346 end');
    },
  );

  test.each([4000, 9000])('a line that it finds is never drawn again, %s lines', async (count) => {
    await render(<File code={long(count)} />);
    await frames();
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'f', ctrlKey: true }));
    window.dispatchEvent(new Event('blur'));
    // In a file with more than 5,000 lines, only the near ones are in the page.
    for (const line of count > 5000 ? [30, 55] : [3000, 700]) {
      const text = textOf(line)?.firstChild;
      if (!text) throw new Error('No line');
      const top = text.parentElement?.getBoundingClientRect().top ?? 0;
      view().scrollTop += top - view().getBoundingClientRect().top - 100;
      await new Promise((done) => setTimeout(done, 1000));
      expect(text.isConnected).toBe(true);
      expect(textOf(line)?.firstChild).toBe(text);
      expect(topOf(line)).toBeGreaterThan(0);
    }
    window.dispatchEvent(new Event('focus'));
  });

  test('with `wrap`, the scroll bar is right from the start and never changes', async () => {
    const words = [
      'one',
      'twenty-two',
      'a/path/of/a/file.ts',
      '漢字',
      'x'.repeat(200),
      '\t',
      'e.g.',
      '(three)',
      '😀',
    ];
    const code = Array.from({ length: 1200 }, (_, at) =>
      Array.from(
        { length: (at * 7) % 31 },
        (_word, place) => words[(at * place + place) % words.length],
      ).join(' '),
    );
    await render(<File code={code} wrap />);
    await frames();
    const total = view().scrollHeight;
    expect(total).toBeGreaterThan(3000 * high);
    for (let part = 0; part <= 40; part++) {
      view().scrollTop = (total * part) / 40;
      await frames(2);
      expect(view().scrollHeight, String(part)).toBe(total);
    }
  });
});

test('the numbers take little room, and each button of old lines stands at the end of what a person sees', async () => {
  const code = ['short', 'a '.repeat(400), 'b', ...long(20)];
  const gone = [
    { before: 1, lines: ['old'] },
    { before: 2, lines: ['old'] },
  ];
  const screen = await render(
    <CodeView label="a" className="test-box" code={code} gone={gone} added={[2]} />,
  );
  await frames();
  const box = view().getBoundingClientRect();
  const start = (textOf(1)?.getBoundingClientRect().left ?? 0) - box.left;
  expect(start).toBeLessThan(43);
  // The signs and the marks of a change need no more room.
  await screen.rerender(<CodeView label="a" className="test-box" code={code} />);
  expect((textOf(1)?.getBoundingClientRect().left ?? 0) - box.left).toBe(start);
  await screen.rerender(<CodeView label="a" className="test-box" code={code} gone={gone} added={[2]} />);
  const right = box.left + view().clientWidth;
  for (const left of [0, 700, 1e6]) {
    view().scrollLeft = left;
    await frames(2);
    expect(chipOf().right, String(left)).toBeLessThanOrEqual(right);
    expect(chipOf().right, String(left)).toBeGreaterThan(right - 16);
  }
  // At the end, no letter is below the button.
  const text = document.createRange();
  text.selectNodeContents(textOf(2) ?? view());
  expect(text.getBoundingClientRect().right).toBeLessThanOrEqual(chipOf().left);
  await expectNoFaults();
});

test.each(['paper', 'transit'])(
  'it is a well alone, and in a panel it has only its lines: %s',
  async (look) => {
    setLook(look, 'light');
    const screen = await render(<CodeView label="a" code={files.small} />);
    expect(styleOfView().backgroundColor).toBe(
      look === 'paper' ? 'rgb(234, 231, 224)' : 'rgb(243, 245, 243)',
    );
    await screen.rerender(<CodeView label="a" code={files.small} variant="plain" />);
    expect([
      styleOfView().backgroundColor,
      styleOfView().borderTopLeftRadius,
      styleOfView().boxShadow,
    ]).toEqual(['rgba(0, 0, 0, 0)', '0px', 'none']);
    // The numbers stay over the code, so they have the color of the panel.
    const side = document.querySelector('.nd-code-view-side') ?? document.body;
    expect(getComputedStyle(side).backgroundColor).toBe(getComputedStyle(document.body).backgroundColor);
  },
);

describe('the place of reading', () => {
  test.each(both)(
    'stays when the width changes with `wrap`: %s',
    async (size) => {
      await render(<File code={files[size]} wrap />);
      await frames();
      view().scrollTop = view().scrollHeight * 0.6;
      await frames();
      const [line, top] = firstLine();
      expect(line).toBeGreaterThan(1000);
      for (const width of [600, 380, 900]) {
        await page.viewport(width, 700);
        await frames(6);
        expect(firstLine()[0], String(width)).toBe(line);
        // A line of other rows can start a little higher.
        expect(Math.abs(topOf(line) - top)).toBeLessThan(22);
        expect(isFull()).toBe(true);
      }
      // Safari needs some seconds for the middle file.
    },
    20_000,
  );

  test.each([3000, 6000])('stays when a person scrolls up in new lines that wrap: %s', async (count) => {
    const mixed = Array.from(
      { length: count },
      (_, at) => `line ${String(at + 1)} ${'averylongword '.repeat(at % 23)}`,
    );
    await render(<File code={mixed} wrap />);
    await frames();
    view().scrollTop = 30_000;
    await frames();
    for (let step = 0; step < 25; step++) {
      const [line] = firstLine();
      const before = topOf(line);
      view().scrollTop -= 130;
      await frames(2);
      expect(topOf(line) - before, String(line)).toBeCloseTo(130, -1);
    }
  });

  test('stays when lines come at the end', async () => {
    const screen = await render(<File code={files.middle.slice(0, 1000)} />);
    await frames();
    view().scrollTop = 10_000;
    await frames();
    const before = firstLine();
    await screen.rerender(<File code={files.middle} />);
    await frames();
    expect(firstLine()).toEqual(before);
    // More lines than the page can have
    await screen.rerender(<File code={files.large} />);
    await frames();
    expect(firstLine()).toEqual(before);
    // A shorter file cannot keep it.
    await screen.rerender(<File code={files.small} />);
    await frames();
    expect(rows()).toHaveLength(20);
    expect(isFull()).toBe(true);
  });
});

/** An application that keeps the place of each tab. */
function Tabs({
  code,
  tab,
  places,
}: {
  code: readonly string[];
  tab: string;
  places: Map<string, number>;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    element.scrollTop = places.get(tab) ?? 0;
    const keep = (): void => void places.set(tab, element.scrollTop);
    element.addEventListener('scroll', keep);
    return () => element.removeEventListener('scroll', keep);
  }, [tab, places]);
  return <CodeView key={tab} label={tab} className="test-box" code={code} scrollRef={box} />;
}

test.each(['small', 'middle', 'large'] as const)(
  'the application keeps the place of a tab: %s',
  async (size) => {
    const code = files[size === 'small' ? 'short' : size];
    const places = new Map([['a', 3210]]);
    const screen = await render(<Tabs code={code} tab="a" places={places} />);
    // Before the first picture
    expect(view().scrollTop).toBe(3210);
    await frames();
    const before = firstLine();
    expect([before[0], view().scrollTop]).toEqual([Math.floor((3210 - space) / high) + 1, 3210]);
    expect(isFull()).toBe(true);
    await screen.rerender(<Tabs code={code} tab="b" places={places} />);
    expect(view().scrollTop).toBe(0);
    view().scrollTop = 1234;
    await frames();
    await screen.rerender(<Tabs code={code} tab="a" places={places} />);
    expect(places.get('b')).toBe(1234);
    await new Promise((done) => requestAnimationFrame(done));
    expect(firstLine()).toEqual(before);
    await frames();
    expect(firstLine()).toEqual(before);
    expect(isFull()).toBe(true);
  },
);

test('a view that does not show for some time keeps its place', async () => {
  const screen = await render(
    <div>
      <File code={files.large} />
    </div>,
  );
  await frames();
  view().scrollTop = 200_000;
  await frames();
  const before = firstLine();
  const around = screen.container.firstElementChild;
  if (!(around instanceof HTMLElement)) throw new Error('No element');
  around.style.display = 'none';
  await frames();
  around.style.display = '';
  await frames();
  expect(firstLine()).toEqual(before);
});

describe('a jump', () => {
  // The light goes away after 600 ms, and a slow computer needs longer than that for a drawing.
  const slow = new CSSStyleSheet();
  slow.replaceSync('.nd-code-view-line, .nd-code-view-line * { &, &::after { animation-duration: 60s } }');
  beforeEach(() => {
    document.adoptedStyleSheets.push(slow);
  });
  afterEach(() => {
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((sheet) => sheet !== slow);
  });

  test.each([
    ['middle', false],
    ['middle', true],
    ['large', false],
    ['large', true],
  ] as const)('is exact, also far away and again: %s, with wrap: %s', async (size, wrap) => {
    const code = files[size];
    const [far, end] = size === 'large' ? [35_001, 49_995] : [2101, 2995];
    const screen = await render(<Jump code={code} line={far} wrap={wrap} />);
    // Before the first picture
    expect(fromMiddle(far)).toBeLessThan(2);
    expect(lit()).toEqual([far]);
    for (const line of [120, end, 7]) {
      await screen.rerender(<Jump code={code} line={line} wrap={wrap} />);
      expect(lit()).toEqual([line]);
      await frames();
      expect(topOf(line)).toBeGreaterThanOrEqual(-1);
      expect(topOf(line) + 21).toBeLessThanOrEqual(view().clientHeight + 1);
      if (line === 120) expect(fromMiddle(line)).toBeLessThan(2);
      expect(isFull()).toBe(true);
    }
    // The same line does nothing, until `jump` is new.
    view().scrollTop = view().scrollHeight / 2;
    await frames();
    await screen.rerender(<Jump code={code} line={7} wrap={wrap} />);
    await frames();
    expect(firstLine()[0]).toBeGreaterThan(1000);
    await screen.rerender(<Jump code={code} line={7} jump={1} wrap={wrap} />);
    expect(lit()).toEqual([7]);
    expect(topOf(7)).toBeGreaterThanOrEqual(0);
  });

  test('lights each line of a range, and shows its start if it is too high', async () => {
    const screen = await render(<Jump line={[120, 128]} />);
    expect(lit()).toEqual([120, 121, 122, 123, 124, 125, 126, 127, 128]);
    expect(topOf(120)).toBeCloseTo(view().clientHeight - (topOf(128) + high), -1);
    await screen.rerender(<Jump line={[2000, 2300]} />);
    await frames();
    expect(topOf(2000)).toBeCloseTo(2 * high, 0);
    // A wrong line does nothing.
    await screen.rerender(<Jump line={90_000} />);
    await frames();
    expect(topOf(2000)).toBeCloseTo(2 * high, 0);
  });

  test('waits for its line', async () => {
    const own = { label: 'a', className: 'test-box', line: 2500 };
    const screen = await render(<CodeView {...own} state="loading" />);
    await screen.rerender(<CodeView {...own} state="cut" code={files.middle.slice(0, 100)} />);
    expect(lit()).toEqual([]);
    await screen.rerender(<CodeView {...own} code={files.middle} />);
    expect(lit()).toEqual([2500]);
  });

  test('works in the strict mode of React and after the HTML of a server', async () => {
    const file = (
      <StrictMode>
        <Jump line={30_000} />
      </StrictMode>
    );
    const host = document.body.appendChild(document.createElement('div'));
    const sent = renderToString(file);
    expect(sent).not.toMatch(/\sstyle=/);
    host.append(...new DOMParser().parseFromString(sent, 'text/html').body.children);
    // The scroll bar is right before the script starts.
    expect(view().scrollHeight).toBe(50_000 * high + 2 * space);
    const fault = vi.spyOn(console, 'error');
    const root = hydrateRoot(host, file);
    await frames(8);
    expect(topOf(30_000)).toBeGreaterThan(0);
    expect(fault).not.toHaveBeenCalled();
    root.unmount();
    host.remove();
  });
});

/** The colors of a part, as a person sees them: of the complete part, or at one place of it. */
async function seenIn(element: Element, x?: number, y?: number): Promise<(readonly number[])[]> {
  const picture = await page.screenshot({ element, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${picture}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.width;
  canvas.height = image.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.drawImage(image, 0, 0);
  const { data } =
    x === undefined || y === undefined
      ? context.getImageData(0, 0, image.width, image.height)
      : context.getImageData(image.width * x, image.height * y, 1, 1);
  return Array.from({ length: data.length / 4 }, (_, at) => Array.from(data.slice(at * 4, at * 4 + 3)));
}
const colorOf = (value: string): number[] => (value.match(/[\d.]+/g) ?? []).slice(0, 3).map(Number);
const isNear = (a: readonly number[], b: readonly number[]): boolean =>
  a.length === 3 && a.every((part, at) => Math.abs(part - (b[at] ?? 1000)) <= 3);

describe('the light of a jump', () => {
  // Letters with a wide stem
  const code = [
    'a',
    'MMM \u2588\u2588\u2588 ---',
    'MMM \u2588\u2588\u2588 ---',
    'MMM \u2588\u2588\u2588 ---',
    'b',
  ];
  const looks = ['paper', 'transit'].flatMap((look) => ['light', 'dark'].map((scheme) => [look, scheme]));

  test.each(looks)('lies below the text, also on a changed line: %s %s', async (look = '', scheme = '') => {
    setLook(look, scheme);
    document.documentElement.dataset['ndMotion'] = 'less';
    await render(
      <CodeView
        label="a"
        code={code}
        added={[2]}
        removed={[3]}
        gone={[{ before: 2, lines: ['old'] }]}
        line={[2, 4]}
      />,
    );
    const ink = colorOf(getComputedStyle(view()).color);
    for (const line of [2, 3, 4]) {
      const row = rowOf(line);
      const [text, side] = [textOf(line), row?.querySelector('.nd-code-view-side')];
      if (!row || !text || !side) throw new Error('No line');
      expect(row.dataset['ndFlash']).toBe('still');
      // With a light above it, no letter would have the complete color of the text.
      const colors = await seenIn(text);
      expect(
        colors.some((each) => isNear(each, ink)),
        `text of ${String(line)}`,
      ).toBe(true);
      // The light is there: behind the code, and below the number. A changed line keeps its clean color.
      const back = colorOf(getComputedStyle(row).backgroundColor);
      const plain = line === 4 ? colorOf(getComputedStyle(view()).backgroundColor) : back;
      expect(isNear((await seenIn(text, 0.8, 0.5))[0] ?? plain, plain), `light of ${String(line)}`).toBe(
        line !== 4,
      );
      expect(isNear((await seenIn(side, 0.98, 0.9))[0] ?? plain, plain), `light at ${String(line)}`).toBe(
        line !== 4,
      );
    }
    // The button of the old lines keeps its color.
    const button = document.querySelector('[data-nd-gone]');
    if (!button) throw new Error('No button');
    const chip = colorOf(getComputedStyle(button).backgroundColor);
    expect(isNear((await seenIn(button, 0.5, 0.12))[0] ?? [], chip)).toBe(true);
    delete document.documentElement.dataset['ndMotion'];
  });
});

const goals = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('[data-nd-goal]')].map(
    (row) => `${row.dataset['ndLine'] ?? ''} ${row.dataset['ndGoal'] ?? ''}`,
  );
const present = (): (string | undefined)[] =>
  [...document.querySelectorAll<HTMLElement>('[aria-current]')].map((row) => row.dataset['ndLine']);
const edgeOf = (line: number): CSSStyleDeclaration =>
  getComputedStyle(rowOf(line)?.querySelector('[data-nd-n]') ?? view(), '::after');

describe('the mark of the last jump', () => {
  test.each(both)(
    'stays after the light until the next one: %s',
    async (size) => {
      const code = files[size];
      const screen = await render(<Jump code={code} line={120} />);
      await expect.poll(() => rowOf(120)?.hasAttribute('data-nd-flash'), { timeout: 5000 }).toBe(false);
      expect(goals()).toEqual(['120 first']);
      // For a screen reader
      expect(present()).toEqual(['120']);
      expect(rowOf(120)?.getAttribute('aria-current')).toBe('location');
      const number = getComputedStyle(rowOf(120)?.querySelector('[data-nd-n]') ?? view());
      const other = getComputedStyle(rowOf(121)?.querySelector('[data-nd-n]') ?? view());
      expect(number.color).not.toBe(other.color);
      expect(Number(number.fontWeight)).toBeGreaterThan(Number(other.fontWeight));
      expect(number.width).toBe(other.width);
      expect([edgeOf(120).width, edgeOf(120).clipPath]).toEqual(['2px', 'none']);
      expect(edgeOf(121).content).toBe('none');
      // It is still there after the reader was at a different place.
      view().scrollTop = view().scrollHeight / 2;
      await frames();
      view().scrollTop = 110 * high;
      await frames();
      expect(goals()).toEqual(['120 first']);
      // A range over two groups of lines, and only its start is the present line.
      await screen.rerender(<Jump code={code} line={[148, 152]} />);
      expect(goals()).toEqual(['148 first', '149 next', '150 next', '151 next', '152 next']);
      expect(present()).toEqual(['148']);
      expect([edgeOf(148).width, edgeOf(149).width]).toEqual(['2px', '2px']);
      await expectNoFaults();
      await screen.rerender(<Jump code={code} />);
      expect([...goals(), ...present()]).toEqual([]);
      // `axe` needs some seconds for the many lines of the middle file.
    },
    20_000,
  );

  test('is different from a selected line, and both can be on one line', async () => {
    const change = vi.fn();
    await render(
      <CodeView
        label="a"
        code={files.small}
        line={[3, 4]}
        selected={[4, 5]}
        onSelectedChange={change}
        added={[3]}
        removed={[4]}
      />,
    );
    const bar = (line: number): string =>
      getComputedStyle(rowOf(line)?.querySelector('.nd-code-view-side') ?? view(), '::before').content;
    expect([3, 4, 5].map((line) => [bar(line) !== 'none', edgeOf(line).content !== 'none'])).toEqual([
      [false, true],
      [true, true],
      [true, false],
    ]);
    // A press selects, and the goal stays.
    rowOf(8)?.querySelector('button')?.click();
    expect(change).toHaveBeenLastCalledWith([8, 8]);
    expect(goals()).toEqual(['3 first', '4 next']);
    await expectNoFaults();
  });
});

describe('the selected lines', () => {
  test('come from a press on the numbers, with Shift for a range', async () => {
    const change = vi.fn();
    const screen = await render(<Selectable code={files.short} onChange={change} />);
    await screen.getByRole('button', { name: 'Line 5', exact: true }).click();
    expect(change).toHaveBeenLastCalledWith([5, 5]);
    await expect.element(screen.getByRole('status')).toHaveTextContent('Line 5 is selected');
    await vi.waitFor(() => press(9, { shiftKey: true }));
    expect(change).toHaveBeenLastCalledWith([5, 9]);
    await expect
      .element(screen.getByRole('button', { name: 'Line 7', exact: true }))
      .toHaveAttribute('aria-pressed', 'true');
    // The first line stays, also in the other direction.
    press(2, { shiftKey: true });
    await expect.poll(() => change.mock.lastCall).toEqual([[2, 5]]);
    await frames(2);
    press(4, { shiftKey: true });
    await expect.poll(() => change.mock.lastCall).toEqual([[4, 5]]);
    await frames(2);
    expect(document.getSelection()?.isCollapsed ?? true).toBe(true);
    press(8);
    await frames(2);
    press(8);
    await expect.poll(() => change.mock.lastCall).toEqual([null]);
    // The focus is on the box, because a button can leave the page.
    expect(document.activeElement).toBe(view());
    await expectNoFaults();
  });

  test('come from the keyboard, and the view follows', async () => {
    const change = vi.fn();
    await render(<Selectable onChange={change} />);
    await userEvent.tab();
    await expect.poll(() => document.activeElement).toBe(view());
    view().scrollTop = 100 * high;
    await frames();
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenLastCalledWith([101, 101]);
    await userEvent.keyboard('{Shift>}{ArrowDown}{ArrowDown}{/Shift}');
    expect(change).toHaveBeenLastCalledWith([101, 103]);
    await userEvent.keyboard('{Shift>}{ArrowUp}{ArrowUp}{ArrowUp}{/Shift}');
    expect(change).toHaveBeenLastCalledWith([100, 101]);
    await frames();
    expect(topOf(100)).toBeGreaterThanOrEqual(0);
    await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
    expect(change).toHaveBeenLastCalledWith([101, 101]);
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenLastCalledWith(null);
  });

  test('without `onSelectedChange`, a number is no button', async () => {
    await render(<File />);
    expect(document.querySelector('.nd-code-view button')).toBeNull();
  });
});

test('the keyboard scrolls, there is one stop for Tab, and no trap', async () => {
  const screen = await render(
    <>
      <Selectable code={files.middle} />
      <button type="button">After</button>
    </>,
  );
  await userEvent.tab();
  await expect.poll(() => document.activeElement).toBe(view());
  await userEvent.keyboard('{End}');
  await expect.poll(() => rowOf(3000) !== null && topOf(3000) < view().clientHeight).toBe(true);
  await userEvent.keyboard('{Home}');
  await expect.poll(() => view().scrollTop).toBe(0);
  await userEvent.keyboard('{PageDown}');
  await expect.poll(() => view().scrollTop).toBeGreaterThan(300);
  const before = view().scrollTop;
  await userEvent.keyboard('{ArrowDown}');
  await expect.poll(() => view().scrollTop).toBeGreaterThan(before);
  await expect.poll(isFull).toBe(true);
  await userEvent.tab();
  await expect.element(screen.getByRole('button', { name: 'After' })).toHaveFocus();
});

describe('a selected text', () => {
  test('stays when its lines leave the page, and a copy has all lines', async () => {
    const code = files.middle.map((line) => `${line}\r`).join('\n');
    await render(<File code={code} />);
    await frames();
    const start = textOf(3)?.firstChild;
    if (!start) throw new Error('No text');
    document.getSelection()?.setBaseAndExtent(start, 5, start, 6);
    view().scrollTop = 40_000;
    await frames();
    // The start is far away, but it is still in the page.
    expect(document.getSelection()?.anchorNode).toBe(start);
    const [line] = firstLine();
    const end = textOf(line)?.firstChild;
    if (!end) throw new Error('No text');
    document.getSelection()?.extend(end, 4);
    const copied = copyOf()?.split('\n') ?? [];
    expect(copied).toHaveLength(line - 2);
    expect(copied[0]).toBe('3 end');
    expect(copied[1]).toBe('line 4 end');
    expect(copied.at(-1)).toBe('line');
    expect(isFull()).toBe(true);
    // Back again, nothing is there two times.
    view().scrollTop = 0;
    await frames();
    expect(rows().filter((row) => row.dataset['ndLine'] === '3')).toHaveLength(1);
    expect(document.getSelection()?.anchorNode).toBe(start);
  });

  test('can be the complete file', async () => {
    await render(<File code={files.middle} />);
    await userEvent.tab();
    await userEvent.keyboard('{ControlOrMeta>}a{/ControlOrMeta}');
    expect(copyOf()).toBe(files.middle.join('\n'));
  });
});

describe('lines that are gone', () => {
  test('have a button with a name at their place, and a press shows them there', async () => {
    const screen = await render(<Gone added={[12]} />);
    const button = screen.getByRole('button', { name: '4 lines removed here' });
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    expect(getComputedStyle(buttonOf(12) ?? view(), '::before').content).toBe('"−4"');
    expect(document.querySelector('[data-nd-change="removed"]')).toBeNull();
    const [top, own, height] = [topOf(12), buttonOf(12)?.getBoundingClientRect().top, view().scrollHeight];
    await expectNoFaults();
    await button.click();
    await expect.element(button).toHaveAttribute('aria-expanded', 'true');
    expect(oldBefore(12).slice(0, 3)).toEqual(['old 1', 'old 2', 'old 3']);
    // They are at the place of the line, all above it stays, and the button too.
    expect(topOf(11)).toBe(top - high);
    expect(topOf(12)).toBeCloseTo(top + 4 * high, 1);
    expect(buttonOf(12)?.getBoundingClientRect().top).toBe(own);
    expect(view().scrollHeight).toBe(height + 4 * high);
    const row = rowOf(12)?.previousElementSibling;
    expect(row?.querySelector('[data-nd-n]')).toBeNull();
    expect(row?.querySelector('.nd-code-view-sign')?.getAttribute('data-nd-word')).toBe('removed');
    // The numbers of the file stay.
    expect(rowOf(12)?.querySelector('[data-nd-n]')?.getAttribute('data-nd-n')).toBe('12');
    expect(rowOf(13)?.getAttribute('aria-rowindex')).toBe('13');
    await expectNoFaults();
    await button.click();
    expect(oldBefore(12)).toEqual([]);
    expect(topOf(12)).toBe(top);
    expect(view().scrollHeight).toBe(height);
  });

  test('are also at the start and at the end, and in a file without lines', async () => {
    const screen = await render(<Gone />);
    await pressGone(1);
    expect(oldBefore(1)).toEqual(['first 1']);
    expect(topOf(1)).toBe(high + space);
    view().scrollTop = 1e6;
    await frames();
    // Two buttons at the end do not lie on each other.
    const [near, end] = [buttonOf(400), buttonOf(401)].map((each) => each?.getBoundingClientRect());
    expect((end?.top ?? 0) - (near?.bottom ?? 0)).toBeGreaterThanOrEqual(0);
    await pressGone(400);
    await pressGone(401);
    view().scrollTop = 1e6;
    await frames();
    const all = [...document.querySelectorAll('.nd-code-view-line')].slice(-5);
    expect(all.map((row) => row.querySelector('.nd-code-view-text')?.textContent?.slice(0, 14))).toEqual([
      'near the end 1',
      'near the end 2',
      'line 400 end',
      'end 1',
      'end 2',
    ]);
    const box = view().getBoundingClientRect();
    expect(all.at(-1)?.getBoundingClientRect().bottom).toBeLessThanOrEqual(box.top + view().clientHeight + 1);
    await screen.rerender(<CodeView label="a" code="" gone={[{ before: 1, lines: old(2) }]} />);
    await expect.element(screen.getByText('This file is empty.')).toBeInTheDocument();
    await screen.getByRole('button', { name: '2 lines removed here' }).click();
    expect(document.querySelectorAll('[data-nd-old]')).toHaveLength(2);
    await expectNoFaults();
  });

  test.each([
    ['middle', false],
    ['middle', true],
    ['large', false],
    ['large', true],
  ] as const)('keep the place of the reader and the jump: %s, with wrap: %s', async (size, wrap) => {
    const own = { size, wrap };
    const screen = await render(<Gone {...own} />);
    await frames();
    await pressGone(12);
    await pressGone(250);
    // Far below, nothing moved.
    for (const line of [2000, 12, 250, files[size].length]) {
      await screen.rerender(<Gone {...own} line={line} />);
      await frames();
      expect(topOf(line), String(line)).toBeGreaterThanOrEqual(-1);
      expect(topOf(line) + 21).toBeLessThanOrEqual(view().clientHeight + 1);
      if (line === 2000) expect(Math.abs(topOf(line) + 10 - view().clientHeight / 2)).toBeLessThan(2);
      expect(isFull()).toBe(true);
    }
    // The reader is below the open lines, and a different place closes.
    await screen.rerender(<Gone {...own} line={300} />);
    await frames();
    const [line, top] = firstLine();
    const total = view().scrollHeight;
    buttonOf(12)?.click();
    if (size === 'large') expect(buttonOf(12)).toBeNull();
    await frames();
    expect(firstLine()[0]).toBe(line);
    expect(Math.abs(firstLine()[1] - top)).toBeLessThan(1);
    if (size === 'middle') expect(total - view().scrollHeight).toBeGreaterThanOrEqual(80);
    // Up through all of them
    for (let part = 0; part < 30; part++) {
      const before = firstLine();
      const row = topOf(before[0]);
      if (view().scrollTop < 300) break;
      view().scrollTop -= 240;
      await frames(2);
      expect(topOf(before[0]) - row, String(before[0])).toBeCloseTo(240, -1);
      expect(isFull()).toBe(true);
    }
  });

  test('tell the application when a person opens them, and only then', async () => {
    const opened = vi.fn<(before: number) => void>();
    const own = { label: 'a', className: 'test-box', code: files.short, onGoneOpen: opened };
    const gone = [
      { before: 3, lines: old(2) },
      { before: 900, lines: old(1) },
    ];
    const screen = await render(<CodeView {...own} gone={gone} />);
    await screen.getByRole('button', { name: '2 lines removed here' }).click();
    expect(opened.mock.calls).toEqual([[3]]);
    await screen.getByRole('button', { name: '2 lines removed here' }).click();
    expect(opened).toHaveBeenCalledOnce();
    await userEvent.keyboard('{Enter}');
    // Safari does not give the focus to a button after a press.
    if (buttonOf(3)?.getAttribute('aria-expanded') === 'false') buttonOf(3)?.click();
    expect(opened.mock.calls).toEqual([[3], [3]]);
    // The application gets its own number, also for a place after the end.
    await pressGone(401);
    expect(opened.mock.lastCall).toEqual([900]);
    // A new list and a new render are not a press.
    await screen.rerender(<CodeView {...own} gone={[{ before: 3, lines: old(5) }]} />);
    await screen.rerender(<CodeView {...own} gone={undefined} />);
    await screen.rerender(<CodeView {...own} gone={gone} />);
    expect(opened).toHaveBeenCalledTimes(3);
  });

  test('are not in a copy and not in the selection of lines', async () => {
    const change = vi.fn();
    const screen = await render(<Gone selected={null} onSelectedChange={change} />);
    await pressGone(12);
    const [start, end] = [textOf(11)?.firstChild, textOf(13)?.firstChild];
    if (!start || !end) throw new Error('No text');
    document.getSelection()?.setBaseAndExtent(start, 0, end, 7);
    expect(copyOf()).toBe([files.short[10], files.short[11], 'line 13'].join('\n'));
    // With an end in the old lines
    const inside = rowOf(12)?.previousElementSibling?.querySelector('.nd-code-view-text')?.firstChild;
    if (!inside) throw new Error('No old line');
    document.getSelection()?.setBaseAndExtent(start, 5, inside, 3);
    expect(copyOf()).toBe(`${files.short[10]?.slice(5) ?? ''}\n`);
    // Only from the old lines: the browser copies what a person selected.
    document.getSelection()?.setBaseAndExtent(inside, 0, inside, 3);
    expect(copyOf()).toBeUndefined();
    document.getSelection()?.removeAllRanges();
    await screen.getByRole('button', { name: 'Line 12', exact: true }).click();
    expect(change).toHaveBeenLastCalledWith([12, 12]);
  });

  test.each(['short', 'large'] as const)('work with the keyboard, as one more stop: %s', async (size) => {
    const screen = await render(
      <>
        <Gone size={size} />
        <button type="button">After</button>
      </>,
    );
    await frames();
    await userEvent.tab();
    expect(document.activeElement).toBe(view());
    // From the place of the reader
    view().scrollTop = 100 * high;
    await frames();
    await userEvent.tab();
    await expect.poll(() => document.activeElement).toBe(buttonOf(250));
    await userEvent.keyboard('{Enter}');
    await frames();
    expect(oldBefore(250)).toHaveLength(40);
    expect(document.activeElement).toBe(buttonOf(250));
    await userEvent.keyboard('{ArrowUp}');
    await expect.poll(() => document.activeElement).toBe(buttonOf(12));
    await expect.poll(() => topOf(12)).toBeGreaterThanOrEqual(0);
    expect(topOf(12)).toBeLessThan(view().clientHeight);
    await userEvent.keyboard(' ');
    await expect.poll(() => oldBefore(12)).toHaveLength(4);
    // The focus stays, also if its line is far away.
    view().scrollTop = 1e7;
    await frames();
    expect(document.activeElement).toBe(buttonOf(12));
    expect(isFull()).toBe(true);
    await userEvent.tab();
    await expect.element(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });
});

describe('the colors', () => {
  const code = ['const a = 1;', 'b < c', 'plain'];

  test('come from tokens or from the HTML of a line, and only for the lines on the screen', async () => {
    const tokens = vi.fn((line: number) =>
      line === 1 ? [{ text: 'const', kind: 'keyword' as const }, { text: ' a = 1;' }] : undefined,
    );
    const screen = await render(<CodeView label="a" code={code} tokens={tokens} />);
    expect(rowOf(1)?.querySelector('[data-kind="keyword"]')?.textContent).toBe('const');
    const color = getComputedStyle(rowOf(1)?.querySelector('span[data-kind]') ?? view()).color;
    expect(color).not.toBe(getComputedStyle(view()).color);
    await screen.rerender(<CodeView label="a" code={code} html={html} />);
    expect(rowOf(1)?.querySelector('[data-kind="keyword"]')?.textContent).toBe('const');
    expect([1, 2, 3].map((line) => textOf(line)?.textContent)).toEqual(code);
    expect(document.querySelector('.nd-code-view b')).toBeNull();
    const many = vi.fn(() => undefined);
    await screen.rerender(<CodeView label="a" className="test-box" code={files.large} tokens={many} />);
    expect(new Set(many.mock.calls.flat()).size).toBeLessThanOrEqual(120);
  });

  test('with a different text do not change the line', async () => {
    await render(<CodeView label="a" code={code} tokens={() => [{ text: 'other', kind: 'keyword' }]} />);
    expect([1, 2, 3].map((line) => textOf(line)?.textContent)).toEqual(code);
  });
});

describe('the marks of a search', () => {
  const marks: CodeMark[] = files.middle.map((_, at) => ({
    line: at + 1,
    from: 5,
    to: 5 + String(at + 1).length,
  }));
  marks.push({ line: 2996, from: 300, to: 305 });
  const Search = ({
    at,
    own = marks,
    code = files.middle,
  }: {
    at?: number;
    own?: readonly CodeMark[];
    code?: readonly string[];
  }): ReactElement => (
    <CodeView
      label="a"
      className="test-box"
      code={code}
      tokens={(line) => [
        { text: 'line ', kind: 'keyword' },
        { text: (files.middle[line - 1] ?? '').slice(5) },
      ]}
      marks={own}
      {...(at !== undefined && { currentMark: at })}
    />
  );

  test('are highlights of the browser, and the view goes to the present one', async () => {
    const screen = await render(<Search at={0} />);
    expect(texts('nd-code-current')).toEqual(['1']);
    expect(texts('nd-code-found').slice(0, 3)).toEqual(['2', '3', '4']);
    expect(document.querySelector('mark')).toBeNull();
    expect(getComputedStyle(textOf(2) ?? view(), '::highlight(nd-code-found)').backgroundColor).not.toBe(
      'rgba(0, 0, 0, 0)',
    );
    await screen.rerender(<Search at={1500} />);
    await frames();
    expect(texts('nd-code-current')).toEqual(['1501']);
    expect(topOf(1501)).toBeGreaterThan(0);
    // A place on the screen does not scroll, and a place at the side does.
    const top = view().scrollTop;
    await screen.rerender(<Search at={1503} />);
    await frames();
    expect(view().scrollTop).toBe(top);
    expect(view().scrollLeft).toBe(0);
    await screen.rerender(<Search at={3000} />);
    await frames();
    const [part] = [...(CSS.highlights.get('nd-code-current') ?? [])];
    expect(texts('nd-code-current')).toEqual([files.middle[2995]?.slice(300, 305)]);
    expect(view().scrollLeft).toBeGreaterThan(500);
    const { left, right } = part instanceof Range ? part.getBoundingClientRect() : new DOMRect();
    expect(left).toBeGreaterThan(view().getBoundingClientRect().left + 40);
    expect(right).toBeLessThan(view().getBoundingClientRect().right);
    await screen.rerender(<Search own={[]} />);
    expect([...texts('nd-code-current'), ...texts('nd-code-found')]).toEqual([]);
    await screen.unmount();
  });

  test('are elements in a browser without highlights', async () => {
    vi.stubGlobal('Highlight', undefined);
    await render(<Search at={2} code={files.short} own={marks.slice(0, 50)} />);
    await frames();
    expect(document.querySelector('mark[data-nd-current]')?.textContent).toBe('3');
    expect(textOf(4)?.querySelector('mark')?.textContent).toBe('4');
    expect(textOf(4)?.textContent).toBe('line 4 end');
    await expectNoFaults();
    vi.unstubAllGlobals();
  });
});

test('each state says what happens', async () => {
  const again = vi.fn();
  const own = { label: 'a.ts' };
  const screen = await render(<CodeView {...own} state="loading" />);
  await expect.element(screen.getByRole('region')).toHaveAttribute('aria-busy', 'true');
  await screen.rerender(<CodeView {...own} code="" />);
  await expect.element(screen.getByText('This file is empty.')).toBeInTheDocument();
  await screen.rerender(<CodeView {...own} state="binary" />);
  await expect
    .element(screen.getByText('This file is not a text, so there are no lines to show.'))
    .toBeInTheDocument();
  await screen.rerender(<CodeView {...own} state="failed" onRetry={again} />);
  await screen.getByRole('button', { name: 'Try again' }).click();
  expect(again).toHaveBeenCalledOnce();
  await screen.rerender(<CodeView {...own} state="cut" code={files.short} className="test-box" />);
  await expect.element(screen.getByText('Only the first 400 lines are here.')).toBeInTheDocument();
  // A new load keeps the last lines.
  await screen.rerender(<CodeView {...own} state="loading" code={files.small} />);
  expect(rows()).toHaveLength(20);
  await expectNoFaults();
});
