import { StrictMode, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Dialog, Prose, Table } from '@nodaic/ui';
import { cutEdges } from '../../ui/tests/cut-edges.ts';
import { FileLink } from '@nodaic/ui';
import { AnswerTable, type AnswerText } from '../src/answer/index.ts';
import { TableTranslation } from '../src/index.ts';
import { answers, files, heads, inText, many, Plain, runColumns, runs } from './answer-examples.tsx';
import { expectNoFaults, setLook } from './answer-setup.ts';

const chromium = navigator.userAgent.includes('Chrome');

beforeEach(async () => {
  await page.viewport(900, 800);
  setLook('paper', 'light');
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

const one = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const box = (): HTMLElement => one('.nd-prose-table');
/** The texts of the first cells. */
const names = (): string[] =>
  [...document.querySelectorAll('tr[data-row]')].map((row) => row.children[0]?.textContent ?? '');
const mark = (column: string) =>
  page.getByRole('button', { name: `Sort and filter: ${column}`, exact: true });
async function open(column: string): Promise<void> {
  await mark(column).click({ force: true });
  await expect.element(page.getByRole('menu')).toBeVisible();
}
async function choose(column: string, item: string, role: 'menuitem' | 'menuitemradio' = 'menuitemradio') {
  await open(column);
  await page.getByRole(role, { name: item, exact: true }).click();
  await expect.poll(() => document.querySelector('[role=menu]')).toBeNull();
}
const Files = ({ rows = files }: { rows?: readonly (readonly AnswerText[])[] }): ReactElement =>
  inText(<AnswerTable caption="Files" columns={heads} rows={rows} />);

/** The place and the size of each cell and of the text after the table, which also says how high the table is. */
function boxes(): string[] {
  return [...document.querySelectorAll('th, td, p')].map((element) => {
    const { x, y, width, height } = element.getBoundingClientRect();
    const { fontSize, fontWeight, color, fontFamily } = getComputedStyle(element);
    const range = document.createRange();
    range.selectNodeContents(element);
    const place = [x, y, width, height].map((value) => value.toFixed(2)).join(' ');
    return `${place} ${fontSize} ${fontWeight} ${color} ${fontFamily}`;
  });
}

const after = (): number => [...document.querySelectorAll('p')].at(-1)?.getBoundingClientRect().top ?? 0;

const widthsIn = (all: string[]): number[] =>
  all.slice(2, 2 + heads.length).map((line) => Math.round(Number(line.split(' ')[2])));

const headWidths = (): number[] => [...document.querySelectorAll('thead th')].map((head) => head.clientWidth);

const groups = (): string[] =>
  [...document.querySelectorAll('.nd-answer-group')].map((group) => group.textContent);

function Chart({ rows = 60 }: { rows?: number }): ReactElement {
  const [current, setCurrent] = useState<number | null>(null);
  return (
    <>
      <button type="button" onClick={() => setCurrent(rows - 5)}>
        From the chart
      </button>
      <output>{String(current)}</output>
      <AnswerTable
        caption="Files"
        columns={heads}
        rows={many(rows)}
        current={current}
        onCurrentChange={setCurrent}
      />
    </>
  );
}

const place = (name: string): number =>
  [...document.querySelectorAll('tr[data-row]')]
    .find((row) => row.children[0]?.textContent === name)
    ?.getBoundingClientRect().top ?? 0;

function copy(from: Node, to: Node): DataTransfer | undefined {
  getSelection()?.setBaseAndExtent(from, 0, to, to.childNodes.length);
  let data: DataTransfer | undefined;
  const read = (event: ClipboardEvent): void => {
    if (event.defaultPrevented) data = event.clipboardData ?? undefined;
  };
  document.addEventListener('copy', read);
  const transfer = new DataTransfer();
  const event = new ClipboardEvent('copy', { bubbles: true, cancelable: true, clipboardData: transfer });
  from.dispatchEvent(event);
  document.removeEventListener('copy', read);
  getSelection()?.removeAllRanges();
  return data;
}

const cellAt = (row: number, column: number): Node => {
  const cell = document.querySelectorAll('tr[data-row]')[row]?.children[column];
  if (!cell) throw new Error('No cell');
  return cell;
};

const long = 'internationalization'.repeat(3);
const hard: readonly (readonly [string, readonly AnswerText[], readonly (readonly AnswerText[])[]])[] = [
  ['files', heads, files],
  ['two columns', ['Name', 'State'], [['A long sentence about the first of the two things in it', 'ok']]],
  ['one column', ['Name'], [['a'], ['b']]],
  ['heads that are longer than their cells', ['A very long head', 'One more long head'], [['1', '2']]],
  [
    'long words',
    ['Word', 'Number'],
    [
      [long, '1'],
      ['a', '2026-12-30'],
    ],
  ],
  [
    '30 columns',
    Array.from({ length: 30 }, (_, i) => `Head ${String(i)}`),
    [Array.from({ length: 30 }, (_, i) => `cell ${String(i)}`)],
  ],
  [
    'elements',
    [{ text: 'Name', node: <em>Name</em> }, 'Code'],
    [
      [
        { text: 'a', node: <strong>a</strong> },
        { text: 'b', node: <code>b()</code> },
      ],
      ['', 'x'],
    ],
  ],
  ['many rows', heads, many(26)],
];

describe('at rest, it is the same as a plain table', () => {
  test.each(['paper', 'transit'].flatMap((look) => [1200, 700, 390].map((width) => [look, width] as const)))(
    '%s, %i px',
    async (look, width) => {
      setLook(look, 'light');
      await page.viewport(width, 800);
      // The first use of a font loads it, for example the one for `em`.
      const first = await render(
        <Prose>
          {hard.map(([name, columns, rows]) => (
            <Plain key={name} columns={columns} rows={rows} />
          ))}
        </Prose>,
      );
      await document.fonts.ready;
      await first.unmount();
      for (const [name, columns, rows] of hard)
        for (const text of [{}, { size: 'large' }, { compact: true }, { quiet: true }] as const) {
          const show = (part: ReactElement): ReactElement => (
            <Prose {...text}>
              <p>Before</p>
              {part}
              <p>After</p>
            </Prose>
          );
          const plain = await render(show(<Plain columns={columns} rows={rows} boxed />));
          const before = boxes();
          const scrolls = [box().scrollWidth, box().scrollHeight];
          await plain.unmount();
          const screen = await render(show(<AnswerTable caption="Table" columns={columns} rows={rows} />));
          expect(boxes(), `${name} ${JSON.stringify(text)}`).toEqual(before);
          expect([box().scrollWidth, box().scrollHeight], name).toEqual(scrolls);
          await screen.unmount();
        }
    },
  );

  test('an alignment gives the same place too, and the first cell can be a button', async () => {
    const plain = await render(<Plain columns={['Name', 'Lines']} rows={[['app.ts', '12']]} />);
    await plain.unmount();
    const rest = await render(
      <AnswerTable caption="Files" columns={['Name', 'Lines']} rows={[['app.ts', '12']]} />,
    );
    const before = boxes();
    await rest.rerender(
      <AnswerTable
        caption="Files"
        columns={['Name', 'Lines']}
        rows={[['app.ts', '12']]}
        current={null}
        onCurrentChange={() => undefined}
      />,
    );
    expect(boxes()).toEqual(before);
  });

  test('outside of a text, it makes one', async () => {
    await render(<AnswerTable caption="Files" columns={heads} rows={files} />);
    expect(one('table').closest('.nd-prose')).not.toBeNull();
  });

  test('100 rows keep the place of the pages', async () => {
    const plain = await render(inText(<Plain rows={many(120)} boxed />));
    const before = after();
    await plain.unmount();
    await render(<Files rows={many(120)} />);
    expect(after()).toBe(before);
  });
});

const scores = ['Page', 'Score', 'Result', 'Before', 'Change'];
const pages = [
  ['Home', '88', '✓ Pass', '71', '+17'],
  ['Search', '64', '✗ Fail', '69', '−5'],
];
/** The place of the words, without the space around them. */
function wordsOf(element: Element | null | undefined): DOMRect {
  if (!element) throw new Error('No element');
  const range = document.createRange();
  range.selectNodeContents(element);
  return range.getBoundingClientRect();
}
const card = (): HTMLElement => one('.nd-prose-card');

describe('the card', () => {
  const both = [
    ['ProseTable', <Plain key="plain" boxed columns={scores} rows={pages} />],
    ['AnswerTable', <AnswerTable key="answer" caption="Scores" columns={scores} rows={pages} />],
  ] as const;

  test.each(
    both.flatMap(([name, part]) =>
      (['paper light', 'paper dark', 'transit dark'] as const).map(
        (palette) => [name, palette, part] as const,
      ),
    ),
  )('%s has the ground, the edge and the corners of a Table: %s', async (_, palette, part) => {
    const [look = '', scheme = ''] = palette.split(' ');
    setLook(look, scheme);
    await render(
      <>
        <Table
          caption="Records"
          columns={[{ key: 'a', header: 'A', cell: String }]}
          rows={[1]}
          rowKey={String}
        />
        <Prose>{part}</Prose>
      </>,
    );
    const same = [...document.querySelectorAll('*')].find(
      (element) =>
        element !== card() &&
        !card().contains(element) &&
        element.querySelector('table') &&
        getComputedStyle(element).boxShadow !== 'none',
    );
    if (!same) throw new Error('No Table');
    const [ours, theirs] = [getComputedStyle(card()), getComputedStyle(same)];
    for (const key of ['backgroundColor', 'borderRadius'] as const) expect(ours[key]).toBe(theirs[key]);
    // The edge is above the head.
    expect(getComputedStyle(card(), '::after').boxShadow).toBe(theirs.boxShadow);
    expect(ours.backgroundColor).toMatch(/^rgb\(/);
    expect(ours.getPropertyValue('corner-shape')).toBe(theirs.getPropertyValue('corner-shape'));
    // The head and the band behind it have one closed color, so there is no seam between two cells.
    const head = getComputedStyle(one('.nd-prose thead')).backgroundColor;
    expect(head).toMatch(/^(?:rgb\(|color\(srgb [^/]+$)/);
    expect(ours.backgroundImage).toContain(head);
  });

  test.each(both.flatMap(([name, part]) => [760, 390].map((width) => [name, width, part] as const)))(
    '%s keeps its words 14 px in, and 24 px after a number: %i px',
    async (_, width, part) => {
      await page.viewport(width, 700);
      await render(<Prose>{part}</Prose>);
      await document.fonts.ready;
      const edge = card().getBoundingClientRect();
      await expect.poll(() => document.querySelectorAll('[data-nd-number]').length).toBe(9);
      for (const row of document.querySelectorAll('tr')) {
        const cells = [...row.children];
        expect(wordsOf(cells[0]).left - edge.left).toBeCloseTo(14, 0);
        const last = cells.at(-1);
        if (!last) throw new Error('No cell');
        expect(last.getBoundingClientRect().right).toBeCloseTo(edge.right, 0);
        expect(getComputedStyle(last).paddingInlineEnd).toBe('14px');
        for (const [index, cell] of cells.entries())
          if (cell.hasAttribute('data-nd-number') && cells[index + 1])
            expect(wordsOf(cells[index + 1]).left - wordsOf(cell).right).toBeGreaterThanOrEqual(23.5);
      }
      const row = one('tbody tr').getBoundingClientRect();
      expect(row.height).toBeGreaterThanOrEqual(36);
      expect(row.height).toBeLessThanOrEqual(40);
      expect(getComputedStyle(one('tbody :is(th, td)')).fontWeight).toBe('500');
      expect(box().scrollWidth).toBe(box().clientWidth);
    },
  );

  test('a column of numbers and the end of the text stand apart in the text too', async () => {
    await render(
      <Prose>
        <Plain columns={scores} rows={pages} />
      </Prose>,
    );
    expect(document.querySelector('.nd-prose-card')).toBeNull();
    const cells = one('tbody tr').children;
    expect(wordsOf(cells[2]).left - wordsOf(cells[1]).right).toBeGreaterThanOrEqual(23.5);
  });

  test.each(['paper', 'transit'])(
    'cuts no edge, no line of the focus and no current row: %s',
    async (look) => {
      setLook(look, 'light');
      await page.viewport(390, 800);
      await render(
        <Dialog open onOpenChange={() => undefined} title="Files">
          <Prose>
            <Plain boxed rows={many(5)} />
            <AnswerTable
              caption="Files"
              columns={heads}
              rows={many(5)}
              current={0}
              onCurrentChange={() => undefined}
            />
          </Prose>
        </Dialog>,
      );
      await expect.poll(() => box().tabIndex).toBe(0);
      expect(cutEdges()).toEqual([]);
      const row = one('tr[aria-current]');
      const around = row.closest('.nd-prose-card')?.getBoundingClientRect();
      expect(row.getBoundingClientRect().left).toBeCloseTo(around?.left ?? 0, 0);
    },
  );

  test.each([420, 760])(
    'a column with sentences has room, so a row has 3 lines at most: %i px',
    async (width) => {
      await page.viewport(width, 800);
      const columns = [...heads, 'Owner', 'Lines', 'Branch'];
      const rows = files.map((row) => [...row, 'Ada', '1204', 'feature/one']);
      for (const part of [
        <Plain key="plain" columns={columns} rows={rows} />,
        <AnswerTable key="answer" caption="Files" columns={columns} rows={rows} />,
      ]) {
        const screen = await render(<Prose>{part}</Prose>);
        const highest = Math.max(
          ...[...document.querySelectorAll('tbody tr')].map((row) => row.getBoundingClientRect().height),
        );
        expect(highest).toBeLessThanOrEqual(3 * 20 + 17);
        await screen.unmount();
      }
    },
  );

  test('a column with some words has room in a narrow place of a wide page too', async () => {
    const rows = [['src/item-10.ts', '900 B', '900 ms', 'failed', 'Two tests are too slow.']];
    for (const part of [
      <Plain key="plain" boxed rows={rows} />,
      <AnswerTable key="answer" caption="Files" columns={heads} rows={rows} />,
    ]) {
      const screen = await render(<Prose>{part}</Prose>);
      screen.container.style.inlineSize = '380px';
      expect(one('tbody tr').getBoundingClientRect().height).toBeLessThanOrEqual(2 * 20 + 17);
      await screen.unmount();
    }
  });

  test('the line of the focus is around the card, and a soft edge fades the words but not the card', async () => {
    await page.viewport(390, 800);
    await render(<Files rows={many(30)} />);
    await expect.poll(() => box().tabIndex).toBe(0);
    box().focus({ focusVisible: true });
    expect(getComputedStyle(card()).outlineStyle).toBe('solid');
    expect(getComputedStyle(box()).outlineStyle).toBe('none');
    expect(getComputedStyle(card()).maskImage).toBe('none');
    box().scrollLeft = 60;
    await expect.poll(() => getComputedStyle(box()).maskImage).toMatch(/gradient/);
    // The same band is behind the head, so its ground stays while its words fade.
    const [size = ''] = getComputedStyle(card()).backgroundSize.split(', ');
    expect(Number.parseFloat(size.split(' ')[1] ?? '')).toBeCloseTo(
      one('thead').getBoundingClientRect().height,
      0,
    );
  });
});

describe('the button in a head', () => {
  test('shows with the pointer, with the focus and while something is active, and never moves the head', async () => {
    await render(<Files />);
    const before = boxes();
    const icon = (): string =>
      getComputedStyle(mark('Size').element().querySelector('.nd-icon') ?? document.body).visibility;
    expect(icon()).toBe('hidden');
    await page.getByRole('columnheader', { name: 'Size' }).hover();
    await expect.poll(icon).toBe('visible');
    await userEvent.hover(document.querySelector('p') ?? document.body);
    await expect.poll(icon).toBe('hidden');
    mark('File').element().focus();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(mark('Size')).toHaveFocus();
    expect(icon()).toBe('visible');
    await userEvent.keyboard('{Enter}');
    await userEvent.keyboard('{ArrowUp}');
    await userEvent.keyboard('{Escape}');
    await expect.element(mark('Size')).toHaveFocus();
    await choose('Size', 'Smallest first');
    mark('Size').element().blur();
    await userEvent.hover(document.querySelector('p') ?? document.body);
    expect(icon()).toBe('visible');
    // WebKit rounds a width that a script gives.
    expect(widthsIn(boxes())).toEqual(widthsIn(before));
  });

  test('stays in the space beside the text, and does not make the table wider', async () => {
    await page.viewport(390, 800);
    await render(<Files />);
    for (const head of document.querySelectorAll('th[scope=col]')) {
      const range = document.createRange();
      const text = [...head.childNodes].find((node) => node instanceof Text);
      if (!text) throw new Error('No text');
      range.selectNodeContents(text);
      const words = range.getBoundingClientRect();
      const button = head.querySelector('.nd-answer-mark')?.getBoundingClientRect();
      if (!button) throw new Error('No button');
      expect(button.left >= words.right - 1 || button.right <= words.left + 1).toBe(true);
    }
  });

  test.runIf(chromium)(
    'always shows on touch, has a large area, and the page scrolls and not the box',
    async () => {
      await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 1 });
      await cdp().send('Emulation.setEmitTouchEventsForMouse', { enabled: true, configuration: 'mobile' });
      try {
        expect(matchMedia('(pointer: coarse)').matches).toBe(true);
        await render(<Files rows={many(40)} />);
        const button = mark('Size').element();
        expect(getComputedStyle(button).opacity).toBe('1');
        const area = getComputedStyle(button, '::after');
        expect(Number.parseFloat(area.height)).toBeGreaterThanOrEqual(44);
        expect(Number.parseFloat(area.width)).toBeGreaterThanOrEqual(44);
        expect(box().scrollHeight).toBe(box().clientHeight);
        expect(getComputedStyle(one('.nd-answer-more')).display).toBe('none');
        const marks = [...document.querySelectorAll('.nd-answer-mark')].map((each) =>
          each.getBoundingClientRect(),
        );
        for (const [index, own] of marks.entries())
          expect(own.left).toBeGreaterThanOrEqual((marks[index - 1]?.right ?? -Infinity) - 0.5);
      } finally {
        await cdp().send('Emulation.setEmitTouchEventsForMouse', { enabled: false });
        await cdp().send('Emulation.setTouchEmulationEnabled', { enabled: false });
      }
    },
  );
});

describe('the sort', () => {
  test('has three steps, knows units, and says it to a screen reader', async () => {
    await render(<Files />);
    await choose('Size', 'Smallest first');
    await expect
      .poll(names)
      .toEqual(['src/item-10.ts', 'src/lib/café.ts', 'src/app.ts', 'src/lib/total.ts', 'src/item-9.ts']);
    await expect
      .element(page.getByRole('columnheader', { name: 'Size' }))
      .toHaveAttribute('aria-sort', 'ascending');
    await choose('Size', 'Largest first');
    // A row without a size is the last one in both orders, so only the first one shows that the new order is there.
    await expect.poll(() => names()[0]).toBe('src/lib/total.ts');
    expect(names().at(-1)).toBe('src/item-9.ts');
    await expect.poll(() => one('output').textContent).toBe('5 rows. Sorted by Size, descending');
    await choose('Size', 'Original order');
    await expect.poll(names).toEqual(files.map(([name]) => name));
    expect(document.querySelector('[aria-sort]')).toBeNull();
    await choose('File', 'Sort A to Z');
    await expect.poll(() => names().slice(1, 3)).toEqual(['src/item-9.ts', 'src/item-10.ts']);
  });

  test('works with the keyboard only', async () => {
    await render(<Files />);
    mark('File').element().focus();
    await userEvent.keyboard('{Enter}');
    await expect.element(page.getByRole('menu')).toBeVisible();
    await userEvent.keyboard('{Home}{ArrowDown}{Enter}');
    await expect.poll(() => names()[0]).toBe('src/lib/total.ts');
    await expect.element(mark('File')).toHaveFocus();
  });
});

describe('the filters', () => {
  test('a text: the line below says how many, and the widths of the columns stay', async () => {
    await render(<Files rows={many(40)} />);
    const before = headWidths();
    await open('File');
    await page.getByRole('textbox', { name: 'Contains' }).fill('file 1');
    await expect
      .poll(names)
      .toEqual(['file 1', ...Array.from({ length: 10 }, (_, index) => `file ${String(10 + index)}`)]);
    expect(headWidths()).toEqual(before);
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => document.querySelector('[role=menu]')).toBeNull();
    await expect.element(page.getByText('11 of 40 rows', { exact: true }).first()).toBeVisible();
    await page.getByRole('button', { name: 'Clear filters' }).click();
    await expect.poll(() => names().length).toBe(40);
    expect(document.querySelector('.nd-answer-foot')).toBeNull();
    expect(document.activeElement).toBe(mark('File').element());
  });

  test('choices, a range with a unit, and no result', async () => {
    await render(<Files />);
    await open('Result');
    await page.getByRole('menuitemcheckbox', { name: /^passed/ }).click();
    await expect.poll(names).toEqual(['src/app.ts', 'src/item-9.ts']);
    await userEvent.keyboard('{Escape}');
    await open('Size');
    await page.getByRole('textbox', { name: 'From (KB)' }).fill('1 GB');
    await expect.element(page.getByText('No row matches.')).toBeVisible();
    await page.getByRole('textbox', { name: 'From (KB)' }).fill('10');
    await expect.poll(names).toEqual(['src/app.ts']);
  });
});

describe('the groups', () => {
  test('have a head with a number, fold, and follow the sort', async () => {
    await render(<Files />);
    await choose('Result', 'Group by this column', 'menuitem');
    await expect.poll(groups).toEqual(['passed2', 'failed1', 'skipped1', 'warning1']);
    expect(document.querySelectorAll('tbody')).toHaveLength(4);
    await page.getByRole('button', { name: 'passed 2' }).click();
    await expect.poll(() => names().length).toBe(3);
    await expect
      .element(page.getByRole('button', { name: 'passed 2' }))
      .toHaveAttribute('aria-expanded', 'false');
    await choose('Result', 'Sort A to Z');
    await expect.poll(groups).toEqual(['failed1', 'passed2', 'skipped1', 'warning1']);
    await choose('Result', 'Fold all', 'menuitem');
    await expect.poll(names).toEqual([]);
    await choose('Result', 'Unfold all', 'menuitem');
    await expect.poll(() => names().length).toBe(5);
    await expectNoFaults();
    await choose('Result', 'Ungroup', 'menuitem');
    await expect.poll(groups).toEqual([]);
  });

  test('are possible only if some rows share a value', async () => {
    await render(<Files />);
    await open('File');
    expect(page.getByRole('menuitem', { name: 'Group by this column' }).query()).toBeNull();
  });
});

describe('many rows', () => {
  test('stay in a box with a head that stays, and the bar goes to the end', async () => {
    await render(<Files rows={many(26)} />);
    expect(one('.nd-answer').getBoundingClientRect().height).toBeLessThanOrEqual(32 * 16);
    const bar = page.getByRole('button', { name: /^\d+ more rows · 26 total ?\. Go to the last row$/ });
    await expect.element(bar).toBeVisible();
    const top = one('thead').getBoundingClientRect().top;
    await bar.click();
    const back = page.getByRole('button', { name: /^26 rows ?\. Go to the first row$/ });
    await expect.element(back).toBeVisible();
    expect(box().scrollTop + box().clientHeight).toBeGreaterThanOrEqual(box().scrollHeight - 1);
    expect(one('thead').getBoundingClientRect().top).toBeCloseTo(top, 0);
    // The rows go below it.
    expect(getComputedStyle(one('thead')).backgroundColor).toMatch(/^(?:rgb\(|color\(srgb [^/]+$)/);
    const last = [...document.querySelectorAll('tr[data-row]')].at(-1)?.getBoundingClientRect();
    expect(last?.bottom).toBeLessThanOrEqual(box().getBoundingClientRect().bottom + 1);
  });

  test('12 rows have no box, and the number in the bar is correct', async () => {
    const screen = await render(<Files rows={many(12)} />);
    expect(box().scrollHeight).toBe(box().clientHeight);
    await screen.rerender(<Files rows={many(40)} />);
    await expect.poll(() => document.querySelector('.nd-answer-more')?.textContent).toMatch(/total/);
    const count = Number.parseInt(one('.nd-answer-more').textContent, 10);
    const edge = one('.nd-answer-more').getBoundingClientRect().top + 1;
    const below = [...document.querySelectorAll('tr[data-row]')].filter(
      (row) => row.getBoundingClientRect().bottom > edge,
    );
    expect(Math.abs(count - below.length)).toBeLessThanOrEqual(1);
  });

  test('from 100 rows on, there are pages, and all rows of a page are in the HTML', async () => {
    const screen = await render(<Files rows={many(99)} />);
    expect(names()).toHaveLength(99);
    await screen.rerender(<Files rows={many(120)} />);
    expect(names()).toHaveLength(50);
    await expect.element(page.getByText('1–50 of 120')).toBeVisible();
    await page.getByRole('button', { name: 'Next page' }).click();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect.poll(() => names()[0]).toBe('file 101');
    await expect.element(page.getByRole('button', { name: 'Next page' })).toBeDisabled();
    expect(one('table').getAttribute('aria-rowcount')).toBe('121');
    expect(one('tr[data-row]').getAttribute('aria-rowindex')).toBe('102');
  });
});

describe('the current row', () => {
  test('comes from inside, and a second press takes it back', async () => {
    await render(<Chart />);
    const button = page.getByRole('button', { name: 'file 2', exact: true });
    await button.click();
    await expect.element(page.getByText('1', { exact: true })).toBeVisible();
    await expect.element(button).toHaveAttribute('aria-pressed', 'true');
    expect(one('tr[aria-current]').textContent).toContain('file 2');
    await button.click();
    await expect.poll(() => document.querySelector('tr[aria-current]')).toBeNull();
  });

  test.each([60, 230])(
    'comes from outside, and the box shows it, but the page does not move: %i rows',
    async (rows) => {
      await render(<Chart rows={rows} />);
      const before = scrollY;
      await page.getByRole('button', { name: 'From the chart' }).click();
      await expect
        .poll(() => document.querySelector('tr[aria-current]')?.textContent)
        .toContain(`file ${String(rows - 4)}`);
      const row = one('tr[aria-current]').getBoundingClientRect();
      const around = box().getBoundingClientRect();
      expect(row.top).toBeGreaterThanOrEqual(around.top);
      expect(row.bottom).toBeLessThanOrEqual(around.bottom + 1);
      expect(scrollY).toBe(before);
    },
  );
});

test('new rows of a stream keep the sort, the filter and the place of reading', async () => {
  const rows = many(60);
  const screen = await render(<Files rows={rows} />);
  await choose('File', 'Sort Z to A');
  await expect.poll(() => names()[0]).toBe('file 60');
  box().scrollTop = 600;
  await expect.poll(() => box().hasAttribute('data-scrolled')).toBe(true);
  await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
  const before = place('file 40');
  await screen.rerender(<Files rows={many(70)} />);
  expect(names()[0]).toBe('file 70');
  // WebKit scrolls by complete pixels.
  expect(Math.abs(place('file 40') - before)).toBeLessThanOrEqual(1);
  await open('Result');
  await page.getByRole('menuitemcheckbox', { name: /^failed/ }).click();
  await screen.rerender(<Files rows={many(80)} />);
  await expect.poll(() => names()).toEqual(expect.arrayContaining(['file 77', 'file 72']));
  expect(names()).toHaveLength(16);
});

test('a part of a stream draws only the new rows', async () => {
  const cell = vi.fn<(name: string) => string>((name) => name);
  const columns = [
    {
      key: 'name',
      header: 'Name',
      value: (run: (typeof runs)[number]) => run.name,
      cell: (run: (typeof runs)[number]) => cell(run.name),
    },
  ];
  const screen = await render(
    <AnswerTable caption="Runs" columns={columns} rows={runs.slice(0, 3)} rowKey="id" />,
  );
  cell.mockClear();
  await screen.rerender(<AnswerTable caption="Runs" columns={columns} rows={runs} rowKey="id" />);
  expect(cell.mock.calls).toEqual([['Publish']]);
});

describe('a copy', () => {
  test('of the selected cells keeps the columns', async () => {
    await render(<Files />);
    // Firefox gives a script no data in this event.
    const data = copy(cellAt(0, 3), cellAt(1, 0));
    if (!data) return;
    expect(data.getData('text/plain')).toBe(
      '\tpassed\tThe start of the program, with all of its parts.\nsrc/item-10.ts\t\t',
    );
    expect(data.getData('text/markdown')).toContain('| File | Result | Note |');
    expect(data.getData('text/html')).toContain('<td>src/item-10.ts</td>');
  });

  test('in one cell, or out of the table, is the one of the browser', async () => {
    await render(<Files />);
    expect(copy(cellAt(0, 0), cellAt(0, 0))).toBeUndefined();
    expect(copy(cellAt(0, 0), one('p:last-of-type'))).toBeUndefined();
  });

  test('of the complete table has all rows that pass the filters', async () => {
    const write = vi.spyOn(navigator.clipboard, 'writeText').mockResolvedValue();
    await render(<Files rows={many(120)} />);
    await choose('File', 'Copy table as Markdown', 'menuitem');
    expect(write.mock.calls[0]?.[0].split('\n')).toHaveLength(122);
    await expect.poll(() => one('output').textContent).toContain('Copied');
    await choose('File', 'Copy table for a spreadsheet', 'menuitem');
    expect(write.mock.calls[1]?.[0].split('\n')[1]).toBe(
      'file 1\t12 KB\t1.2 s\tpassed\tThe start of the program, with all of its parts.',
    );
    write.mockRestore();
  });
});

describe('texts of a program', () => {
  test('are no HTML, and a table can have empty cells, long rows and 200 columns', async () => {
    const rows = [['<img src=x onerror=alert(1)>', 'b', 'more', 'and more'], ['a'], [], ['=1+1', '']];
    const screen = await render(<AnswerTable caption="Table" columns={['<b>A</b>', '']} rows={rows} />);
    expect(document.querySelector('img, b')).toBeNull();
    expect(document.querySelectorAll('thead th')).toHaveLength(4);
    expect([...document.querySelectorAll('tr[data-row]')].map((row) => row.children.length)).toEqual([
      4, 4, 4, 4,
    ]);
    await open('2');
    await userEvent.keyboard('{Escape}');
    await screen.unmount();
    const wide = Array.from({ length: 200 }, (_, index) => `Column ${String(index)}`);
    await render(<AnswerTable caption="Table" columns={wide} rows={[wide, wide]} />);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(900);
    await expect.poll(() => box().tabIndex).toBe(0);
  });

  test('heads with the same name are different columns', async () => {
    await render(
      <AnswerTable
        caption="Table"
        columns={['A', 'A']}
        rows={[
          ['1', '2'],
          ['2', '1'],
        ]}
      />,
    );
    await mark('A').last().click({ force: true });
    await page.getByRole('menuitemradio', { name: 'Smallest first' }).click();
    await expect.poll(names).toEqual(['2', '1']);
  });
});

describe('a screen reader', () => {
  test.each(Object.entries(answers))('%s: axe finds no fault', async (_, part) => {
    await render(<StrictMode>{inText(part)}</StrictMode>);
    await expectNoFaults();
  });

  test('gets a table with a name, and the open menu has no fault', async () => {
    await render(<Files />);
    await expect.element(page.getByRole('table', { name: 'Files' })).toBeInTheDocument();
    await expect.element(page.getByRole('rowheader', { name: 'src/app.ts' })).toBeInTheDocument();
    for (const column of ['File', 'Size', 'Result']) {
      await open(column);
      for (const animation of document.getAnimations()) animation.finish();
      await expectNoFaults();
      await userEvent.keyboard('{Escape}');
    }
  });

  test('gets the texts in a different language', async () => {
    await render(
      <TableTranslation
        words={{ columnOptions: (column) => `Spalte ${column}`, copyMarkdown: 'Als Markdown kopieren' }}
      >
        <Files />
      </TableTranslation>,
    );
    await page.getByRole('button', { name: 'Spalte Size' }).click({ force: true });
    await expect.element(page.getByRole('menuitem', { name: 'Als Markdown kopieren' })).toBeVisible();
  });
});

test('the mark of a head reacts around it, and its ring stands free of it', async () => {
  await render(inText(<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey="id" />));
  const button = document.querySelector<HTMLElement>('.nd-answer-mark');
  const icon = button?.querySelector('.nd-icon')?.getBoundingClientRect();
  const head = button?.closest('th');
  if (!button || !icon || !head) throw new Error('No mark');
  // The pointer comes over the name, as the one of a person does.
  await userEvent.hover(head);
  const { left, top, width, height } = icon;
  const [x, y] = [left + width / 2, top + height / 2];
  const reach = (stepX: number, stepY: number): number => {
    let far = 0;
    while (
      far < 60 &&
      button.contains(document.elementFromPoint(x + stepX * (far + 1), y + stepY * (far + 1)))
    )
      far++;
    return far;
  };
  expect(reach(-1, 0) + reach(1, 0)).toBeGreaterThanOrEqual(30);
  expect(reach(0, -1) + reach(0, 1)).toBeGreaterThanOrEqual(24);
  button.focus({ focusVisible: true });
  const area = button.getBoundingClientRect();
  const ring = getComputedStyle(button, '::before');
  expect(ring.outlineStyle).toBe('solid');
  // Its line of 2 px goes 1 px into the box.
  expect(area.left + Number.parseFloat(ring.left) + 1).toBeLessThanOrEqual(left - 1);
  expect(area.right - Number.parseFloat(ring.right) - 1).toBeGreaterThanOrEqual(left + width + 1);
});

test('from right to left, the button is on the other side, and the bars start there', async () => {
  document.documentElement.dir = 'rtl';
  await render(inText(<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey="id" />));
  const head = page.getByRole('columnheader', { name: 'Name' }).element();
  const button = head.querySelector('.nd-answer-mark')?.getBoundingClientRect();
  const range = document.createRange();
  range.selectNodeContents(head.firstChild ?? head);
  expect(button?.right).toBeLessThanOrEqual(range.getBoundingClientRect().left + 1);
  // The drawing is the one of a text from left to right, in a mirror.
  const cell = document.querySelector('[data-nd-share]');
  if (!cell) throw new Error('No bar');
  expect(getComputedStyle(cell, '::after').scale).toBe('-1 1');
});

test('the bars have one zero, and a negative one goes to the other side', async () => {
  await render(inText(<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey="id" />));
  const bars = [...document.querySelectorAll('tr[data-row]')].map((row) => {
    const cell = row.querySelectorAll('td')[1];
    // The bar is a background, so it costs no element.
    expect(cell?.children).toHaveLength(0);
    return ['from', 'to'].map((end) =>
      Number.parseFloat(cell?.style.getPropertyValue(`--nd-share-${end}`) ?? ''),
    );
  });
  const [minus, plus, zero, less] = bars;
  expect(minus?.[1]).toBeCloseTo(plus?.[0] ?? 0, 0);
  expect(less?.[1]).toBeCloseTo(plus?.[0] ?? 0, 0);
  expect((zero?.[1] ?? 0) - (zero?.[0] ?? 0)).toBeLessThan(0.5);
  expect((plus?.[1] ?? 0) - (plus?.[0] ?? 0)).toBeGreaterThan((minus?.[1] ?? 0) - (minus?.[0] ?? 0));
});

test('a state has a word and an icon, and a path breaks only after a "/"', async () => {
  await page.viewport(390, 800);
  await render(inText(<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey="id" />));
  await expect.element(page.getByText('Failed')).toBeVisible();
  expect(document.querySelectorAll('[data-nd-state] > .nd-icon')).toHaveLength(4);
  for (const piece of document.querySelectorAll('.nd-cell-piece'))
    expect(piece.getClientRects()).toHaveLength(1);
});

test('on a phone, a column with sentences has room for 16 characters, and a number stays in one line', async () => {
  await page.viewport(390, 800);
  await render(<Files />);
  const note = page.getByRole('columnheader', { name: 'Note' }).element();
  const zero = document.createElement('span');
  zero.textContent = '0'.repeat(16);
  note.append(zero);
  const least = zero.getBoundingClientRect().width;
  zero.remove();
  expect(note.getBoundingClientRect().width).toBeGreaterThanOrEqual(least - 1);
  for (const row of document.querySelectorAll('tr[data-row]')) {
    const range = document.createRange();
    const cell = row.children[1];
    if (!cell?.textContent) continue;
    range.selectNodeContents(cell);
    expect(range.getClientRects()).toHaveLength(1);
  }
});

test.runIf(chromium)(
  'with the colors of the system, the current row and the active head are visible',
  async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      await render(
        inText(<AnswerTable caption="Runs" columns={runColumns} rows={runs} rowKey="id" current="b" />),
      );
      const cells = [...document.querySelectorAll('tr[data-row] th')].map(
        (cell) => getComputedStyle(cell).backgroundColor,
      );
      expect(cells[1]).not.toBe(cells[0]);
    } finally {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    }
  },
);

test('50 tables have one observer, no timer, and only one menu entry each', async () => {
  const observe = vi.spyOn(globalThis, 'ResizeObserver');
  const timer = vi.spyOn(globalThis, 'setInterval');
  await render(
    <>
      {Array.from({ length: 50 }, (_, index) => (
        <Files key={index} />
      ))}
    </>,
  );
  expect(observe.mock.calls.length).toBeLessThanOrEqual(1);
  expect(timer).not.toHaveBeenCalled();
  observe.mockRestore();
  timer.mockRestore();
});

/** The names of the buttons that the Tab key goes to. */
const tabStops = (): string[] =>
  [...document.querySelectorAll('.nd-answer-mark[tabindex="0"]')].map(
    (button) => button.getAttribute('aria-label')?.split(': ')[1] ?? '',
  );

test.each(['ltr', 'rtl'])('the arrow keys go from head to head: %s', async (direction) => {
  document.documentElement.dir = direction;
  await page.viewport(390, 800);
  await render(
    <>
      <Files />
      <button type="button">After the table</button>
    </>,
  );
  const [forward, backward] =
    direction === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
  expect(tabStops()).toEqual(['File']);
  mark('File').element().focus();
  await userEvent.keyboard(forward);
  await expect.element(mark('Size')).toHaveFocus();
  await expect.poll(tabStops).toEqual(['Size']);
  await userEvent.keyboard('{End}');
  await expect.element(mark('Note')).toHaveFocus();
  await userEvent.keyboard(forward);
  await expect.element(mark('Note')).toHaveFocus();
  await userEvent.keyboard(backward);
  await expect.element(mark('Result')).toHaveFocus();
  await userEvent.keyboard('{Home}');
  await expect.element(mark('File')).toHaveFocus();
  await userEvent.keyboard(backward);
  await expect.element(mark('File')).toHaveFocus();
  // One stop: the next one is after the heads.
  await userEvent.keyboard('{Tab}');
  await expect.element(page.getByRole('button', { name: 'After the table' })).toHaveFocus();
});

test('after a choice in the menu, the stop is at this column', async () => {
  await render(<Files />);
  await choose('Size', 'Smallest first');
  await expect.element(mark('Size')).toHaveFocus();
  expect(tabStops()).toEqual(['Size']);
});

test.each(['ltr', 'rtl'])('a short last head does not make the table scroll: %s', async (direction) => {
  document.documentElement.dir = direction;
  for (const last of ['i', '#', 'No', { header: 'i', align: 'end' } as const]) {
    const screen = await render(
      inText(<AnswerTable caption="Table" columns={['Name', last]} rows={[['A long name', '1']]} />),
    );
    const { scrollWidth, clientWidth } = box();
    expect(scrollWidth, JSON.stringify(last)).toBe(clientWidth);
    await screen.unmount();
  }
});

test('a row with an empty first cell can be the current one, and keeps its size', async () => {
  const rows = [
    ['', 'second'],
    ['—', 'dash'],
    ['', ''],
  ];
  const change = vi.fn<(row: number | null) => void>();
  const plain = await render(<Plain columns={['A', 'B']} rows={rows} />);
  await plain.unmount();
  const show = (press: boolean): ReactElement =>
    press ? (
      <AnswerTable caption="Table" columns={['A', 'B']} rows={rows} current={null} onCurrentChange={change} />
    ) : (
      <AnswerTable caption="Table" columns={['A', 'B']} rows={rows} />
    );
  const screen = await render(show(false));
  const before = boxes();
  await screen.rerender(show(true));
  expect(boxes()).toEqual(before);
  for (const name of ['second', 'dash', 'Row 3'])
    await page.getByRole('button', { name, exact: true }).click();
  expect(change.mock.calls).toEqual([[0], [1], [2]]);
  await expectNoFaults();
});

test('a screen reader hears the new page, and nothing at the start', async () => {
  await render(<Files rows={many(120)} />);
  const status = one('output');
  expect(status.textContent).toBe('');
  await page.getByRole('button', { name: 'Next page' }).click();
  await expect.poll(() => status.textContent).toBe('120 rows. Page 2 of 3');
  expect(one('output')).toBe(status);
});

test('the box has a role and the name of the table only while it scrolls', async () => {
  const screen = await render(<Files rows={many(40)} />);
  await expect.element(page.getByRole('group', { name: 'Files' })).toBeInTheDocument();
  await expectNoFaults();
  await screen.rerender(<Files rows={many(3)} />);
  await expect.poll(() => box().getAttribute('role')).toBeNull();
  expect(
    box()
      .getAttributeNames()
      .filter((name) => /^(?:aria-.+|tabindex)$/.test(name)),
  ).toEqual([]);
});

test('the number of a line stays with the name of its file', async () => {
  const paths = ['data-model.md', 'src/credit-notes/monthly-credit.ts'];
  const words = 'Some words that say what is wrong in this file, and what a person can do about it now.';
  await render(
    <Files
      rows={paths.map((path) => [
        { text: path, node: <FileLink path={path} lines="124" href="/a" /> },
        '12 KB',
        '1 s',
        'failed',
        words.repeat(2),
      ])}
    />,
  );
  const numbers = [...document.querySelectorAll('.nd-file-link-lines')];
  expect(numbers).toHaveLength(2);
  for (const number of numbers) {
    const cell = number.closest('td')?.getBoundingClientRect() ?? new DOMRect();
    expect(number.getClientRects()).toHaveLength(1);
    expect(number.getBoundingClientRect().left - cell.left).toBeGreaterThan(60);
  }
});

test('without controls, the heads have only their words', async () => {
  await render(
    inText(<AnswerTable caption="Runs" controls={false} columns={['Name', 'Lines']} rows={[['a', '1']]} />),
  );
  expect(document.querySelectorAll('.nd-answer button')).toHaveLength(0);
  expect(document.querySelectorAll('.nd-answer th > *')).toHaveLength(0);
});
