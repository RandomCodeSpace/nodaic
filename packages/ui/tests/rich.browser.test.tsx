// A rich text with the CSS as the build makes it: parts of Nodaic and content of other libraries keep their design in it.
import { useLayoutEffect, type ReactElement, type ReactNode } from 'react';
import { afterAll, beforeAll, beforeEach, describe, expect, inject, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import '../src/looks/paper-fonts.css';
import './rooms.css';
import paper from '../src/looks/paper.css?inline';
import * as ui from '../src/index.ts';
import { beside, inside, parts } from './parts.tsx';
import { drawn } from './finger.ts';

const { Code, DescriptionList, FileLink, List, ListItem, Prose, ProseImage, ProseTable, Row } = ui;
const sheet = document.createElement('style');
sheet.textContent = `${inject('css')['styles.css'] ?? ''}${paper}`;

beforeAll(async () => {
  document.head.prepend(sheet);
  // The width of a text must be the same on each computer.
  await Promise.all(
    [
      '400 14px "Figtree Variable"',
      'italic 400 14px "Figtree Variable"',
      '400 14px "JetBrains Mono Variable"',
    ].map((font) => document.fonts.load(font)),
  );
  expect(document.fonts.check('400 14px "JetBrains Mono Variable"')).toBe(true);
  document.documentElement.dataset['ndScheme'] = 'light';
  document.documentElement.dataset['ndMotion'] = 'less';
  document.documentElement.style.pointerEvents = 'none';
  // The code of an open menu loads later. After this, each menu opens at once.
  const screen = await render(parts['Menu']);
  await vi.waitFor(() => {
    if (!document.querySelector('.nd-menu-item')) throw new Error('No menu');
  });
  await screen.unmount();
});
afterAll(() => {
  sheet.remove();
  delete document.documentElement.dataset['ndMotion'];
});
beforeEach(async () => {
  document.documentElement.style.pointerEvents = '';
  await page.viewport(800, 900);
});

/** `ShowMore` measures its content, and then it shows its button. */
const measured = (root: Element): Promise<void> =>
  expect.poll(() => root.querySelector('.nd-more > button'), { timeout: 10_000 }).not.toBeNull();

/**
 * All values of each element, without the names that React makes. An origin follows the size, and Firefox rounds it in a
 * different way each time.
 */
function design(root: Element, names?: readonly string[]): string[] {
  document.getAnimations().forEach((animation) => animation.cancel());
  // Nobody sees a hidden text, or what Base UI adds for the focus and for forms.
  const seen = ':not(.nd-hidden, span:not([class]):empty, input:not([class]))';
  return [...root.querySelectorAll(seen)].flatMap((element) =>
    ['', '::before', '::after'].flatMap((pseudo) => {
      const style = getComputedStyle(element, pseudo);
      if (pseudo && (style.content === 'none' || style.content === 'normal')) return [];
      const place = `${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}${pseudo}`;
      return (
        names ??
        [...style].filter(
          (name) =>
            !/^--|^(?:-webkit-)?(?:transform|perspective)-origin/.test(name) &&
            // A block in a text has the space of the text around it.
            !(element.parentElement === root && /^margin-(?:block|top|bottom)/.test(name)),
        )
      ).map((name) => `${place} ${name}: ${style.getPropertyValue(name)}`);
    }),
  );
}

function box(container: Element): Element {
  const found = container.querySelector('[data-box]');
  if (!found) throw new Error('No box');
  return found;
}

/** These take the size, the color and the height of the line from the text around them. */
const inText = new Set([
  'Code',
  'Duration',
  'FileLink',
  'FormErrors',
  'Highlight',
  'Kbd',
  'Link',
  'Note',
  'RelativeTime',
  'Text',
]);
/** The facts in a text have their values at the same edge as the words of a list. */
const own = new Set(['Prose', 'ProseTable', 'DescriptionList', 'Translation', 'Theme', 'Shell', ...inText]);
const examples: [string, ReactElement][] = [
  ...Object.entries(parts),
  ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [name, around(part)]),
].filter(([name]) => !own.has(name) && !name.endsWith('Icon'));

test('a part of Nodaic has the same design in a text and outside of it', async () => {
  // The pointer of an earlier test must not be over a part.
  document.documentElement.style.pointerEvents = 'none';
  const faults: string[] = [];
  for (const [name, part] of examples) {
    const all = (
      <>
        {part}
        {beside[name]}
      </>
    );
    const outside = await render(<div data-box="">{all}</div>);
    // It measures its content first.
    if (name === 'ShowMore') await measured(outside.container);
    if (name === 'Workspace') await drawn(4);
    const wanted = design(box(outside.container));
    await outside.unmount();
    for (const quiet of [false, true]) {
      const within = await render(
        <Prose data-box="" compact={quiet} quiet={quiet}>
          {all}
        </Prose>,
      );
      if (name === 'ShowMore') await measured(within.container);
      if (name === 'Workspace') await drawn(4);
      const found = design(box(within.container));
      if (wanted.length !== found.length) faults.push(`${name}: a different number of elements`);
      faults.push(
        ...found
          .filter((value, index) => value !== wanted[index])
          .slice(0, 3)
          .map((value) => `${name}: ${value}, and not ${String(wanted[found.indexOf(value)])}`),
      );
      await within.unmount();
    }
  }
  expect(faults.slice(0, 30).join('\n')).toBe('');
  // It draws each part three times, and WebKit needs more than 20 seconds for all of them.
}, 60_000);

/** The styles of libraries, as they are outside of each layer. */
const library = `
  .in-text { color: var(--nd-text) }
  .hljs { background: rgb(13, 17, 23); color: rgb(201, 209, 217); padding: 16px; display: block }
  .hljs-keyword { color: rgb(255, 123, 114); font-weight: 700 }
  .katex { font: normal 1.21em/1.2 KaTeX_Main, serif; text-indent: 0 }
  .katex .mord { color: rgb(1, 2, 3) }
  .katex-html p { margin: 0 }
  .drawing .label p { margin: 0; color: rgb(9, 9, 9) }
  .drawing .edge { stroke: rgb(0, 128, 0); fill: none }`;
const foreign = (
  <>
    <pre
      className="shiki"
      ref={(element) => element?.setAttribute('style', 'background:#24292e;color:#e1e4e8')}
    >
      <code>
        <span className="line">
          <span ref={(element) => element?.setAttribute('style', 'color:#F97583')}>const</span> a
        </span>
      </code>
    </pre>
    <pre className="hljs">
      <code>
        <span className="hljs-keyword">const</span> b
      </code>
    </pre>
    <span className="katex">
      <span className="katex-html">
        <span className="mord">x</span>
      </span>
    </span>
    <svg className="drawing" viewBox="0 0 100 50" width="100" height="50">
      <g>
        <path className="edge" d="M0 0L10 10" />
        <rect width="10" height="10" fill="#abcdef" />
      </g>
      <foreignObject width="100" height="30">
        <div className="label">
          <p>
            Start <code>a</code>
          </p>
        </div>
      </foreignObject>
    </svg>
  </>
);
const shown = [
  'color',
  'background-color',
  'padding-top',
  'padding-left',
  'border-top-width',
  'border-top-left-radius',
  'font-family',
  'font-size',
  'font-weight',
  'fill',
  'stroke',
  'display',
];

test.each([
  ['normal', <Prose key="" data-box="" />],
  ['compact', <Prose key="" compact data-box="" />],
])('content of other libraries keeps its styles in a text: %s', async (_, prose) => {
  const theirs = document.createElement('style');
  theirs.textContent = library;
  document.head.append(theirs);
  try {
    // It takes the color of the text around it, as it does in each page.
    const outside = await render(
      <div data-box="" className="in-text">
        {foreign}
      </div>,
    );
    const wanted = design(box(outside.container), shown);
    await outside.unmount();
    const within = await render(<prose.type {...prose.props}>{foreign}</prose.type>);
    const found = design(box(within.container), shown);
    expect(found.filter((value, index) => value !== wanted[index])).toEqual([]);
  } finally {
    theirs.remove();
  }
});

test('a text in a part in a text has the styles of a text', async () => {
  const screen = await render(
    <Prose>
      <p>Outside</p>
      <ui.Note title="Note">
        <p className="part">In the note</p>
        <Prose compact>
          <p>Inside</p>
        </Prose>
      </ui.Note>
    </Prose>,
  );
  const spaces = [...screen.container.querySelectorAll('p')].map(
    (paragraph) => getComputedStyle(paragraph).marginBlockEnd,
  );
  expect(spaces).toEqual(['12.25px', '2px', '0px']);
});

const wide = (cells: number): ReactElement => (
  <tbody>
    <tr>
      {Array.from({ length: cells }, (_, index) => (
        <td key={index}>internationalization</td>
      ))}
    </tr>
  </tbody>
);

const scrolling = (cells: number): ReactElement => (
  <Prose>
    <ProseTable>{wide(cells)}</ProseTable>
  </Prose>
);

const boxedRows = (count: number): ReactElement => (
  <Prose>
    <ProseTable boxed>
      <tbody>
        {Array.from({ length: count }, (_, index) => (
          <tr key={index}>
            <td>{'line '.repeat(3)}</td>
          </tr>
        ))}
      </tbody>
    </ProseTable>
  </Prose>
);

describe('Prose', () => {
  test('the compact form has less space, and titles at the size of the text', async () => {
    const screen = await render(
      <Prose compact>
        <h1>Title</h1>
        <p>One</p>
        <p>Two</p>
        <ul>
          <li>Three</li>
        </ul>
      </Prose>,
    );
    const [title, one, two, list] = [...screen.container.querySelectorAll('h1, p, ul')].map((element) =>
      getComputedStyle(element),
    );
    expect([
      title?.fontSize,
      title?.marginTop,
      one?.marginBottom,
      list?.paddingLeft,
      list?.marginBottom,
    ]).toEqual([two?.fontSize, '0px', '10px', '16px', '0px']);
  });

  test('the strong form has the weight and the lines of a title, and its links and code stay clear', async () => {
    const screen = await render(
      <Prose strong>
        <p>
          Must <code>pnpm build</code> run before the <a href="#release">release</a>?
        </p>
        <h2>Title</h2>
      </Prose>,
    );
    const styleOf = (selector: string): CSSStyleDeclaration => {
      const element = screen.container.querySelector(selector);
      if (!element) throw new Error(`No ${selector}`);
      return getComputedStyle(element);
    };
    const text = styleOf('p');
    expect(text.fontWeight).toBe(styleOf('h2').fontWeight);
    expect(Number.parseFloat(text.lineHeight) / Number.parseFloat(text.fontSize)).toBeCloseTo(1.4, 1);
    expect(styleOf('a').color).not.toBe(text.color);
    expect(styleOf('a').textDecorationLine).toBe('underline');
    expect(styleOf('code').backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    expect(styleOf('code').fontFamily).not.toBe(text.fontFamily);
  });

  test('the quiet form is smaller and dim, also its titles, and an old text is dim', async () => {
    const screen = await render(
      <>
        <Prose quiet>
          <h2>Title</h2>
          <p>Text</p>
        </Prose>
        <Prose>
          <p>
            Text <del>old</del>
          </p>
        </Prose>
      </>,
    );
    const dim = 'rgb(85, 83, 79)';
    const color = (selector: string): string => {
      const element = screen.container.querySelector(selector);
      return element ? getComputedStyle(element).color : '';
    };
    expect(['h2', 'p', 'del'].map(color)).toEqual([dim, dim, dim]);
    const text = screen.container.querySelector('p');
    expect(text && getComputedStyle(text).fontSize).toBe('13px');
  });

  test.each([
    ['a plain table', (cells: number) => <table>{wide(cells)}</table>, 'table'],
    ['ProseTable', (cells: number) => <ProseTable>{wide(cells)}</ProseTable>, '.nd-prose-table'],
  ])('%s scrolls alone, and a word stays in one piece', async (_, table, scroller) => {
    await page.viewport(390, 700);
    const screen = await render(<Prose>{table(8)}</Prose>);
    const element = screen.container.querySelector(scroller);
    if (!element) throw new Error('No table');
    expect(element.scrollWidth).toBeGreaterThan(element.clientWidth);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    const cell = screen.container.querySelector('td');
    const range = document.createRange();
    range.selectNodeContents(cell ?? element);
    expect(range.getClientRects()).toHaveLength(1);
    if (CSS.supports('animation-timeline: scroll()')) {
      // The browser tells the size of the box together with a picture. A page of WebKit that just started can need seconds for
      // its first one, and before that nobody sees the table.
      await drawn();
      await expect
        .poll(() => Number.parseFloat(getComputedStyle(element).getPropertyValue('--nd-fade-end')))
        .toBeGreaterThan(24);
      expect(getComputedStyle(element).getPropertyValue('--nd-fade-start')).toBe('0px');
    }
  });

  test('ProseTable has a tab stop only if it scrolls', async () => {
    await page.viewport(390, 700);
    const screen = await render(scrolling(8));
    const element = screen.container.querySelector('.nd-prose-table');
    await expect.poll(() => element?.getAttribute('tabindex')).toBe('0');
    await screen.rerender(scrolling(1));
    await expect.poll(() => element?.getAttribute('tabindex')).toBeNull();
  });

  test.each([
    ['its own name', { 'aria-label': 'Files' }, undefined, 'Files'],
    ['a caption', {}, 'All files', 'All files'],
    ['its heads', {}, undefined, 'File, Size'],
  ])('the box of a ProseTable that scrolls has a role and %s', async (_, props, caption, name) => {
    await page.viewport(390, 700);
    const show = (word: string): ReactElement => (
      <Prose>
        <ProseTable {...props}>
          {caption ? <caption>{caption}</caption> : null}
          <thead>
            <tr>
              <th>File</th>
              <th>Size</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>{word}</td>
              <td>12 KB</td>
            </tr>
          </tbody>
        </ProseTable>
      </Prose>
    );
    const screen = await render(show('internationalization'.repeat(5)));
    await expect.element(page.getByRole('group', { name, exact: true })).toBeInTheDocument();
    const around = screen.container.querySelector<HTMLElement>('.nd-prose-table');
    around?.focus();
    await screen.rerender(show('short'));
    // The focus stays, and the stop goes away with it.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
    expect(document.activeElement).toBe(around);
    around?.blur();
    await expect.poll(() => around?.getAttributeNames().toSorted()).toEqual(['class']);
  });

  test('ProseTable has soft edges and no scroll bar, and a short number stays in one line', async () => {
    await page.viewport(390, 700);
    const screen = await render(
      <Prose>
        <ProseTable>
          <tbody>
            <tr>
              <td>2026-12-30</td>
              <td>12 KB</td>
              <td>{'Many words that need room. '.repeat(9)}</td>
              <td>{'internationalization '.repeat(4)}</td>
              <td>{'internationalization '.repeat(4)}</td>
            </tr>
          </tbody>
        </ProseTable>
      </Prose>,
    );
    const element = screen.container.querySelector<HTMLElement>('.nd-prose-table');
    if (!element) throw new Error('No table');
    expect(element.offsetHeight - element.clientHeight).toBe(0);
    const mask = (): string => getComputedStyle(element).maskImage;
    await expect.poll(mask).toContain('linear-gradient');
    if (!CSS.supports('animation-timeline: scroll()')) {
      expect([element.dataset['moreLeft'], element.dataset['moreRight']]).toEqual([undefined, '']);
      element.scrollLeft = element.scrollWidth;
      await expect
        .poll(() => [element.dataset['moreLeft'], element.dataset['moreRight']])
        .toEqual(['', undefined]);
    }
    for (const cell of [...screen.container.querySelectorAll('td')].slice(0, 2)) {
      const range = document.createRange();
      range.selectNodeContents(cell);
      expect(range.getClientRects()).toHaveLength(1);
    }
  });

  test('code in a text has the corners of the part `Code`', async () => {
    const screen = await render(
      <Prose>
        <p>
          <code>raw</code> <ui.Code>part</ui.Code>
        </p>
      </Prose>,
    );
    const [raw, part] = [...screen.container.querySelectorAll('code')].map((code) => {
      const style = getComputedStyle(code);
      return [style.borderTopLeftRadius, style.getPropertyValue('corner-shape')];
    });
    expect(raw).toEqual(part);
  });

  test('a boxed ProseTable stays small only from 13 rows on', async () => {
    await page.viewport(900, 700);
    const screen = await render(boxedRows(12));
    const element = screen.container.querySelector('.nd-prose-table');
    expect(element?.scrollHeight).toBe(element?.clientHeight);
    await screen.rerender(boxedRows(40));
    // 12 complete rows, without a line at the edge of the box
    expect(element?.clientHeight).toBe(510);
    await expect.poll(() => element?.getAttribute('tabindex')).toBe('0');
  });

  test('a block formula starts at the start and scrolls alone', async () => {
    const theirs = document.createElement('style');
    theirs.textContent =
      '.katex-display { display: block; margin: 1em 0; text-align: center } .katex-display > .katex { display: block; text-align: center; white-space: nowrap }';
    document.head.append(theirs);
    await page.viewport(390, 700);
    const screen = await render(
      <Prose>
        <span className="katex-display">
          <span className="katex">
            <span className="mord">{'x + y = z, '.repeat(30)}</span>
          </span>
        </span>
      </Prose>,
    );
    const formula = screen.container.querySelector('.katex-display');
    if (!formula) throw new Error('No formula');
    expect(formula.scrollWidth).toBeGreaterThan(formula.clientWidth);
    expect(formula.querySelector('.mord')?.getBoundingClientRect().left).toBe(
      formula.getBoundingClientRect().left,
    );
    theirs.remove();
  });

  test('gives a style to the places that the application found', async () => {
    const screen = await render(
      <Prose>
        <p>A word in a text</p>
      </Prose>,
    );
    const paragraph = screen.container.querySelector('p');
    if (!paragraph) throw new Error('No text');
    // Without a search, the rules cost nothing.
    expect(getComputedStyle(paragraph, '::highlight(nd-found)').backgroundColor).toBe('rgba(0, 0, 0, 0)');
    screen.container.dataset['ndFind'] = '';
    const style = getComputedStyle(paragraph, '::highlight(nd-found)');
    const other = getComputedStyle(paragraph, '::highlight(nd-found-current)');
    expect(style.backgroundColor).toBe('rgb(247, 227, 161)');
    expect(other.backgroundColor).not.toBe(style.backgroundColor);
  });
});

const line = (part: ReactElement | string): ReactElement => (
  <Prose>
    <p>The file {part} has the total.</p>
  </Prose>
);

const lineHeight = (): number => document.querySelector('p')?.getBoundingClientRect().height ?? 0;

const placeOf = (selector: string): number[] => {
  const { left, top, width, height } =
    document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();
  return [left, top, width, height];
};

const linkWidth = (): number => document.querySelector('.nd-file-link')?.getBoundingClientRect().width ?? 0;

/** The box of one letter. */
const letterIn = (node: ChildNode | null | undefined, at: number): DOMRect => {
  const range = document.createRange();
  if (node) {
    range.setStart(node, at);
    range.setEnd(node, at + 1);
  }
  return range.getBoundingClientRect();
};

describe('FileLink', () => {
  test('a line keeps its height, also while the file opens, and the width stays', async () => {
    const screen = await render(line('total'));
    const plain = lineHeight();
    await screen.rerender(line(<FileLink path="src/total.ts" />));
    const before = linkWidth();
    expect(lineHeight()).toBe(plain);
    await screen.rerender(line(<FileLink path="src/total.ts" busy />));
    expect(linkWidth()).toBe(before);
    expect(lineHeight()).toBe(plain);
    await screen.rerender(line(<FileLink path="src/total.ts" missing />));
    expect(lineHeight()).toBe(plain);
  });

  test('a press opens the file, but not while it opens already', async () => {
    const press = vi.fn<() => void>();
    const screen = await render(<FileLink path="src/total.ts" onClick={press} />);
    await page.getByRole('button', { name: 'src/total.ts' }).click();
    await screen.rerender(<FileLink path="src/total.ts" onClick={press} busy />);
    await page.getByRole('button', { name: 'src/total.ts' }).click({ force: true });
    expect(press).toHaveBeenCalledOnce();
  });

  test.each([
    ['src/total.ts', undefined],
    ['src/components/invoices/monthly-credit-note-report.test.tsx', '25-30'],
  ])(
    'a plain name has the height of the link without its space, and nothing to press: %s',
    async (path, lines) => {
      await page.viewport(900, 600);
      const both = { path, ...(lines === undefined ? {} : { lines }) };
      const screen = await render(line(<FileLink {...both} plain />));
      const link = document.querySelector('.nd-file-link');
      if (!link) throw new Error('No name');
      const paragraph = placeOf('p');
      const inner = '.nd-file-link > :is(.nd-file-link-short, .nd-file-link-box)';
      const before = placeOf(inner);
      const { color } = getComputedStyle(document.querySelector('p') ?? document.body);
      expect(getComputedStyle(link).color).toBe(color);
      expect(getComputedStyle(document.querySelector(inner) ?? link).backgroundColor).toBe(
        'rgba(0, 0, 0, 0)',
      );
      expect(link.matches('a, button, [tabindex], [role]')).toBe(false);
      expect(document.querySelector('p')?.innerText.replaceAll(/\s+/g, ' ')).toContain(path);
      for (const pressed of [
        <FileLink key="" {...both} href="/a" />,
        <FileLink key="" {...both} onClick={() => undefined} />,
      ]) {
        await screen.rerender(line(pressed));
        // WebKit gives the place of a button in steps of 1/64 px.
        const [left = 0, top = 0, width = 0, height = 0] = placeOf(inner);
        const space = Number.parseFloat(getComputedStyle(document.querySelector(inner) ?? link).paddingLeft);
        expect(space).toBeGreaterThan(2);
        for (const [at, value] of [left, top, width - 2 * space, height].entries())
          expect(Math.abs(value - (before[at] ?? 0))).toBeLessThan(0.1);
        expect(placeOf('p')).toEqual(paragraph);
      }
      // In JavaScript, an application can give both. Then nothing can press it.
      const wrong = { href: '/a', onClick: () => undefined, busy: true };
      await screen.rerender(line(<FileLink {...both} plain {...(wrong as object)} />));
      expect(screen.container.querySelector('a, button, [aria-busy]')).toBeNull();
    },
  );

  test('a plain name stands in a text as a word, and in a row at the start of the other texts', async () => {
    await page.viewport(900, 600);
    await render(
      <>
        <p>
          (<FileLink path="spec.md" plain />
          ). The checklist
        </p>
        <Row onClick={() => undefined}>
          <FileLink path="src/components/invoices/monthly-credit-note-report.test.tsx" plain />
        </Row>
        <Row onClick={() => undefined}>
          <span id="other">A text</span>
        </Row>
      </>,
    );
    const words = document.querySelector('p');
    const name = words?.querySelector('.nd-file-link-short')?.getBoundingClientRect() ?? new DOMRect();
    expect(name.left - letterIn(words?.firstChild, 0).right).toBeLessThan(0.6);
    expect(letterIn(words?.lastChild, 0).left - name.right).toBeLessThan(0.6);
    const inRow = document.querySelector('.nd-file-link-box')?.getBoundingClientRect().left ?? 0;
    expect(inRow).toBeCloseTo(document.querySelector('#other')?.getBoundingClientRect().left ?? -1, 0);
  });

  test('a plain name in a row does not take the press of the row', async () => {
    const press = vi.fn<() => void>();
    await render(
      <Row onClick={press}>
        <FileLink path="src/components/invoices/monthly-credit-note-report.test.tsx" plain />
      </Row>,
    );
    const row = page.getByRole('button', {
      name: 'src/components/invoices/monthly-credit-note-report.test.tsx',
    });
    await row.click();
    expect(press).toHaveBeenCalledOnce();
    expect(getComputedStyle(document.querySelector('.nd-file-link') ?? document.body).cursor).toBe('pointer');
  });

  test('an address that can run code is plain code', async () => {
    const screen = await render(<FileLink path="a.ts" href="javascript:alert(1)" />);
    expect(screen.container.querySelector('a, button')).toBeNull();
    expect(screen.container.querySelector('code')?.textContent).toBe('a.ts');
  });

  test('without room, the folder goes away first and the ending stays', async () => {
    await page.viewport(320, 600);
    const screen = await render(
      line(<FileLink path="src/components/invoices/monthly-credit-note-report-of-march.test.tsx" />),
    );
    const all = screen.container.querySelector('.nd-file-link-box');
    const name = screen.container.querySelector('.nd-file-link-name');
    expect(
      screen.container.querySelector('.nd-file-link-folder')?.getBoundingClientRect().width,
    ).toBeLessThan(1);
    expect(name?.getAttribute('data-end')).toMatch(/\.test\.tsx$/);
    expect(name?.getBoundingClientRect().right).toBeLessThanOrEqual(all?.getBoundingClientRect().right ?? 0);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  });

  test.each([
    ['src/lib/monthly report.tsx', ['src/', 'lib/', 'monthly report.tsx']],
    ['src/credit-notes/monthly-credit report.test.tsx', undefined],
  ])('in a cell, a name goes to the next line only after a "/": %s', async (path, lines) => {
    const screen = await render(
      <Prose>
        <table>
          <tbody>
            <tr>
              <td>
                <FileLink path={path} />
              </td>
              <td>{'Many words that need the room of the table. '.repeat(20)}</td>
            </tr>
          </tbody>
        </table>
      </Prose>,
    );
    const link = screen.container.querySelector('.nd-file-link-short, .nd-file-link-box');
    // One box for each line, and the last piece is the longest one.
    expect(link?.getClientRects().length).toBe(2);
    if (lines) expect(link?.textContent).toBe(lines.join(''));
    const cell = screen.container.querySelector('td');
    expect(cell?.scrollWidth).toBeLessThanOrEqual(cell?.clientWidth ?? 0);
  });

  describe.each([
    'data-model.md',
    'src/credit-notes/monthly-credit.ts',
    'packages/server/src/the-session-store-of-the-user.ts',
  ])('the number of a line stays with the end of the name: %s', (path) => {
    const words = 'Some words that say what is wrong in this file, and what a person can do about it now.';
    const links = [
      <FileLink key="a" path={path} lines="124-130" href="/a" />,
      <FileLink key="b" path={path} lines="124-130" onClick={() => undefined} />,
      <FileLink key="c" path={path} lines="124-130" plain />,
    ];
    const table = (
      <table>
        <tbody>
          {links.map((link) => (
            <tr key={link.key}>
              <td>{link}</td>
              <td>{words}</td>
            </tr>
          ))}
        </tbody>
      </table>
    );
    /** The number is one box, and it starts with the last letters of the name. */
    const check = (): void => {
      const numbers = [...document.querySelectorAll('.nd-file-link-lines')];
      expect(numbers).toHaveLength(3);
      for (const number of numbers) {
        expect(number.getClientRects()).toHaveLength(1);
        expect(number.textContent || number.getAttribute('data-text')).toBe(`${path.slice(-3)}:124-130`);
        const cell = number.closest('td') ?? document.body;
        expect(cell.scrollWidth).toBeLessThanOrEqual(cell.clientWidth + 1);
      }
    };
    test.each([
      ['Markdown', <Prose key="">{table}</Prose>],
      [
        'ProseTable',
        <Prose key="">
          <ui.ProseTable>{table}</ui.ProseTable>
        </Prose>,
      ],
      [
        'Table',
        <ui.Table
          key=""
          caption="Faults"
          columns={[
            { key: 'file', header: 'File', cell: ({ link }: { link: ReactElement }) => link },
            { key: 'fault', header: 'Fault', cell: () => words },
          ]}
          rows={links.map((link) => ({ link }))}
          rowKey={({ link }) => String(link.key)}
        />,
      ],
    ])('in a column with room, on the line of the name: %s', async (_, part) => {
      for (const direction of ['ltr', 'rtl']) {
        document.documentElement.dir = direction;
        await page.viewport(900, 700);
        const screen = await render(part);
        check();
        for (const link of document.querySelectorAll('.nd-file-link')) {
          const number = link.querySelector('.nd-file-link-lines')?.getBoundingClientRect() ?? new DOMRect();
          // More of the name stands before it in the same line.
          const starts = [...link.querySelectorAll('.nd-icon, .nd-file-link-piece, .nd-file-link-name')]
            .flatMap((each) => Array.from(each.getClientRects()))
            .filter(({ top, bottom }) => top < number.bottom - 4 && bottom > number.top + 4)
            .map(({ left }) => left);
          expect(number.left - Math.min(...starts)).toBeGreaterThan(40);
        }
        await screen.unmount();
      }
      document.documentElement.removeAttribute('dir');
    });

    test('in a cell of 120 px, nothing goes out of the cell', async () => {
      await page.viewport(900, 700);
      await render(<div className="test-small-cells">{table}</div>);
      for (const cell of document.querySelectorAll('td:first-child'))
        expect(cell.getBoundingClientRect().width).toBeCloseTo(120, 0);
      check();
      for (const part of document.querySelectorAll('.nd-file-link *')) {
        const cell = part.closest('td')?.getBoundingClientRect() ?? new DOMRect();
        for (const { left, right } of part.getClientRects()) {
          // The ground can go a little over the edge, but never the letters.
          expect(left).toBeGreaterThanOrEqual(cell.left - 1.5);
          expect(right).toBeLessThanOrEqual(cell.right + 1.5);
        }
      }
    });

    test('a copy has no more signs, in a text and in a cell', async () => {
      const both = [`The file ${path}:124-130 has the total.`, `${path}:124-130`];
      await render(
        <>
          {line(<FileLink path={path} lines="124-130" href="/a" />)}
          <table>
            <tbody>
              <tr>
                <td>
                  <FileLink path={path} lines="124-130" href="/a" />
                </td>
              </tr>
            </tbody>
          </table>
        </>,
      );
      for (const [at, name] of ['p', 'td'].entries()) {
        const element = document.querySelector(name);
        if (element) getSelection()?.selectAllChildren(element);
        expect(getSelection()?.toString().trim()).toBe(both[at]);
      }
      getSelection()?.removeAllRanges();
    });
  });

  test.each(['src/total.ts', 'src/components/a-long-name-of-a-file.test.tsx'])(
    'a copy has the name one time and in one line: %s',
    async (path) => {
      const screen = await render(line(<FileLink path={path} />));
      getSelection()?.selectAllChildren(screen.container);
      expect(getSelection()?.toString().trim()).toBe(`The file ${path} has the total.`);
      getSelection()?.removeAllRanges();
    },
  );
});

const size = (): number[] => {
  const { width = 0, height = 0 } = document.querySelector('.nd-prose-image')?.getBoundingClientRect() ?? {};
  return [Math.round(width), Math.round(height)];
};

describe('ProseImage', () => {
  const picture = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="200"/>')}`;
  test('has its size before the picture is there, and opens it large', async () => {
    let before: number[] = [];
    // React runs this before the browser can load the picture.
    function First({ children }: { children: ReactNode }): ReactNode {
      useLayoutEffect(() => {
        before = size();
      }, []);
      return children;
    }
    await render(
      <First>
        <ProseImage src={picture} alt="Sales" width={400} height={200} />
      </First>,
    );
    await expect.poll(() => document.querySelector('img')?.naturalWidth).toBe(400);
    expect(before[1]).toBeGreaterThan(190);
    expect(size()).toEqual(before);
    await page.getByRole('button', { name: 'Sales' }).click();
    await expect.element(page.getByRole('dialog', { name: 'Sales' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('button', { name: 'Sales' })).toHaveFocus();
    await expect.poll(() => document.querySelector('[role="dialog"]')).toBeNull();
  });

  test('without a size, the box is the same before, after and if the picture fails', async () => {
    const screen = await render(<ProseImage src={picture} alt="Sales" />);
    const before = size();
    await expect.poll(() => document.querySelector('img')?.naturalWidth).toBe(400);
    expect(size()).toEqual(before);
    await screen.rerender(<ProseImage src="/no-such-image.png" alt="Sales" />);
    await expect.element(page.getByText('Sales')).toBeVisible();
    expect(document.querySelector('img')).toBeNull();
    expect(size()).toEqual(before);
  });
});

test('a compact list has low rows, and its titles start at one place', async () => {
  const screen = await render(
    <List compact marks="word">
      <ListItem title="One" mark={<ui.Tag tone="danger">High</ui.Tag>} />
      <ListItem title="Two" mark={<ui.Tag>Low</ui.Tag>} />
    </List>,
  );
  const rows = [...screen.container.querySelectorAll('li')].map((row) => row.getBoundingClientRect().height);
  expect(rows.map(Math.round)).toEqual([28, 28]);
  const starts = [...screen.container.querySelectorAll('.nd-list-title')].map(
    (title) => title.getBoundingClientRect().left,
  );
  expect(starts[0]).toBe(starts[1]);
});

const facts = (label: string): ReactElement => (
  <DescriptionList
    compact
    items={[
      { key: 'a', label: 'Id', value: '1482' },
      { key: 'b', label, value: 'main' },
    ]}
  />
);

test('the names of a compact description list are as wide as the longest one, and at most 40%', async () => {
  const screen = await render(facts('Branch'));
  const starts = (): number[] =>
    [...screen.container.querySelectorAll('dd')].map((value) => value.getBoundingClientRect().left);
  expect(new Set(starts()).size).toBe(1);
  expect(starts()[0]).toBeLessThan(120);
  await screen.rerender(facts('A very long name for a fact '.repeat(20)));
  const width = screen.container.querySelector('dl')?.getBoundingClientRect().width ?? 0;
  expect(starts()[0]).toBeLessThanOrEqual(width * 0.4 + 20);
});

/** How wide the first column is, and how wide the words of its longest name are. */
const widths = (): { column: number; words: number }[] =>
  [...document.querySelectorAll('dl')].map((list) => ({
    column: Number.parseFloat(getComputedStyle(list).gridTemplateColumns),
    words: Math.max(
      ...[...list.querySelectorAll('dt')].map((name) => {
        const range = document.createRange();
        range.selectNodeContents(name);
        return range.getBoundingClientRect().width;
      }),
    ),
  }));

describe('a compact description list in a text', () => {
  const short = (
    <DescriptionList
      compact
      items={[
        { key: 'a', label: 'Checks', value: 'All passed' },
        { key: 'b', label: 'Open', value: 'The date' },
      ]}
    />
  );
  test('that is alone gives the names only the room of their words', async () => {
    await page.viewport(900, 600);
    await render(<Prose>{short}</Prose>);
    const [one] = widths();
    expect(one?.words).toBeGreaterThan(20);
    expect(one?.column).toBeLessThanOrEqual((one?.words ?? 0) + 1);
  });

  test('has the same start as a second one, and as a list with words as marks', async () => {
    await page.viewport(900, 600);
    const screen = await render(
      <Prose>
        {short}
        <p>Text</p>
        {facts('A longer name')}
      </Prose>,
    );
    const [first, second] = widths();
    expect(first?.column).toBe(112);
    expect(second?.column).toBe(112);
    await screen.rerender(
      <Prose>
        {short}
        <List marks="word">
          <ListItem mark="Build" title="One" />
        </List>
      </Prose>,
    );
    expect(widths()[0]?.column).toBe(112);
  });

  test('has the same start as each other block at each width of the text, and needs no container for it', async () => {
    const screen = await render(
      <div>
        <Prose>
          {short}
          <DescriptionList items={[{ key: 'a', label: 'Host', value: 'One' }]} />
          <List marks="word">
            <ListItem mark="Build" title="One" />
          </List>
          <List compact marks="word">
            <ListItem mark="Build" title="One" />
          </List>
        </Prose>
      </div>,
    );
    const place = screen.container.firstElementChild;
    if (!(place instanceof HTMLElement)) throw new Error('No place');
    await page.viewport(900, 600);
    // Below 30 rem, the column is narrow.
    for (const [width, column, compact = column] of [
      // There, the value of a compact list is below its name.
      [340, 72, 340],
      [478, 72],
      [486, 112],
      [700, 112],
    ] as const) {
      place.style.inlineSize = `${String(width)}px`;
      const names = [...place.querySelectorAll('dl:not([data-compact]) dt, .nd-list-mark')];
      expect(widths()[0]?.column).toBe(compact);
      expect(names.map((name) => name.getBoundingClientRect().width)).toEqual([column, column, column]);
    }
  });
});

const linesOf = (element: Element): number => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return new Set([...range.getClientRects()].map(({ top }) => Math.round(top / 6))).size;
};
const startsOf = (selector: string): number[] =>
  [...document.querySelectorAll(selector)].map((part) => Math.round(part.getBoundingClientRect().left));

describe('a name that is longer than its column', () => {
  const long = 'Branches other than main';
  test.each([900, 700])(
    'stays on one line in a text of %i px, and all values keep one edge',
    async (width) => {
      await page.viewport(width, 700);
      await render(
        <Prose>
          <DescriptionList
            compact
            items={[
              { key: 'a', label: long, value: 'One' },
              { key: 'b', label: 'Host', value: 'Two' },
            ]}
          />
          <DescriptionList compact items={[{ key: 'a', label: 'Host', value: 'One' }]} />
          <DescriptionList
            items={[
              { key: 'a', label: long, value: 'One' },
              { key: 'b', label: 'Host', value: 'Two' },
            ]}
          />
          <List marks="word">
            <ListItem mark={long} title="One" actions={<button type="button">Open</button>} />
            <ListItem mark="Build" title="Two" />
          </List>
        </Prose>,
      );
      for (const name of document.querySelectorAll('dt, .nd-list-mark')) expect(linesOf(name)).toBe(1);
      const [first, second, alone, third, fourth] = startsOf('dd');
      expect(second).toBe(first);
      expect(fourth).toBe(third);
      // The other list keeps the column that all short ones have.
      expect(alone).toBeLessThan(first ?? 0);
      expect(new Set(startsOf('.nd-list-body')).size).toBe(1);
      // The words and the button of a row are on one line.
      const [body, action] = ['.nd-list-body', '.nd-list-actions'].map((name) =>
        document.querySelector(name)?.getBoundingClientRect(),
      );
      expect(action?.left).toBeGreaterThan(body?.left ?? 0);
      expect(action?.top).toBeLessThan(body?.bottom ?? 0);
    },
  );

  test.each([900, 600])('stays in one piece also as code in a text of %i px', async (width) => {
    await page.viewport(width, 700);
    const code = 'TestListenersRunInParallel';
    const items = [
      { key: 'a', label: <Code>{code}</Code>, value: 'It starts two servers and stops one of them.' },
      { key: 'b', label: 'Host', value: 'One' },
    ];
    await render(
      <Prose>
        <DescriptionList compact items={items} />
        <DescriptionList compact items={[{ key: 'a', label: 'Host', value: 'One' }]} />
        <DescriptionList items={items} />
        <List marks="word">
          <ListItem mark={<Code>{code}</Code>} title="One" />
        </List>
      </Prose>,
    );
    const names = [...document.querySelectorAll('.nd-code')];
    expect(names.map(({ textContent }) => textContent)).toEqual([code, code, code]);
    for (const name of names) expect(linesOf(name)).toBe(1);
  });

  test('leaves enough room for the value in a narrow part of a wide page', async () => {
    await page.viewport(900, 700);
    const { container } = await render(
      <div>
        <Prose>
          <DescriptionList items={[{ key: 'a', label: `${long} `.repeat(4), value: 'One' }]} />
        </Prose>
      </div>,
    );
    const place = container.firstElementChild;
    if (!(place instanceof HTMLElement)) throw new Error('No place');
    place.style.inlineSize = '320px';
    const value = document.querySelector('dd')?.getBoundingClientRect() ?? new DOMRect();
    expect(value.width).toBeGreaterThanOrEqual(150);
    expect(value.right).toBeLessThanOrEqual(place.getBoundingClientRect().right + 1);
  });

  test('breaks only when it takes a large part of the text', async () => {
    await page.viewport(900, 700);
    await render(
      <Prose>
        <DescriptionList compact items={[{ key: 'a', label: `${long} `.repeat(8), value: 'One' }]} />
        <DescriptionList compact items={[{ key: 'a', label: 'Host', value: 'One' }]} />
      </Prose>,
    );
    const [list] = document.querySelectorAll('dl');
    const { width, left } = list?.getBoundingClientRect() ?? new DOMRect();
    expect((startsOf('dd')[0] ?? 0) - left).toBeLessThanOrEqual(width * 0.4 + 14);
  });

  test('stands above its value on a phone', async () => {
    await page.viewport(390, 700);
    await render(
      <Prose>
        <DescriptionList compact items={[{ key: 'a', label: long, value: 'One' }]} />
        <DescriptionList compact items={[{ key: 'a', label: 'Host', value: 'One' }]} />
      </Prose>,
    );
    const [name, value] = ['dt', 'dd'].map((part) => document.querySelector(part)?.getBoundingClientRect());
    expect(value?.top).toBeGreaterThanOrEqual((name?.bottom ?? 0) - 1);
    expect(value?.left).toBe(name?.left);
  });
});

const answer = (index: number): ReactElement => (
  <Prose key={index} compact>
    <h2>Title</h2>
    <p>
      A <strong>text</strong> with <code>code</code> and <a href="#a">a link</a>.
    </p>
    <ul>
      <li>One</li>
      <li>Two</li>
    </ul>
    <p>The end</p>
  </Prose>
);

test('1,000 texts are fast', async () => {
  const start = performance.now();
  const screen = await render(<div>{Array.from({ length: 1000 }, (_, index) => answer(index))}</div>);
  document.body.getBoundingClientRect();
  const first = performance.now() - start;
  // Without and with the styles, the browser calculates each style again.
  const before = performance.now();
  sheet.disabled = true;
  document.body.getBoundingClientRect();
  sheet.disabled = false;
  document.body.getBoundingClientRect();
  const styles = performance.now() - before;
  console.info(
    `1000 texts: ${String(screen.container.querySelectorAll('*').length)} elements, ${first.toFixed(0)} ms, all styles two times ${styles.toFixed(0)} ms`,
  );
  expect(first).toBeLessThan(4000);
});

test('a link to a file has lines, a label and a note, and a name of its own', async () => {
  const long = 'src/components/invoices/monthly-credit-note-report-of-march.test.tsx';
  const screen = await render(
    <Prose>
      <p>
        <FileLink path="src/app.ts" lines="25-30" href="/a" />
        <FileLink path={long} lines="7" note="temporary" href="/b" />
        <FileLink path="src/app.ts" label="the report" href="/c" aria-label="Open the report" />
        <FileLink path="src/old.ts" lines="3" missing />
      </p>
    </Prose>,
  );
  expect(screen.container.querySelector('[href="/a"]')?.textContent).toBe('src/app.ts:25-30');
  await expect.element(page.getByRole('link', { name: 'src/app.ts 25-30' })).toBeVisible();
  await expect.element(page.getByRole('link', { name: `${long} 7 temporary` })).toBeVisible();
  await expect.element(page.getByRole('link', { name: 'Open the report' })).toHaveTextContent('the report');
  expect(screen.container.querySelector('code')?.textContent).toBe('src/old.ts:3');
  const all = screen.container.querySelector('[href="/b"] .nd-file-link-box');
  expect(all?.scrollWidth).toBeLessThanOrEqual((all?.clientWidth ?? 0) + 1);
});

test('a large text has larger letters, also with less space and in a second text', async () => {
  const screen = await render(
    <Prose size="large" compact>
      <p>One</p>
      <ui.Card>
        <Prose size="large">
          <p>Two</p>
        </Prose>
        <Prose size="large" quiet>
          <p>Three</p>
        </Prose>
      </ui.Card>
    </Prose>,
  );
  const sizes = [...screen.container.querySelectorAll('p')].map((text) => getComputedStyle(text).fontSize);
  expect(sizes).toEqual(['15px', '15px', '14px']);
});

test('equal code gets a quiet mark, and other elements do not', async () => {
  // The oldest browsers have no such marks.
  if (!CSS.supports('selector(::highlight(a))')) return;
  await render(
    <Prose data-nd-same="">
      <p>
        Text <code>total</code>
      </p>
    </Prose>,
  );
  const [text, code] = [document.querySelector('p'), document.querySelector('p code')];
  if (!text || !code) throw new Error('No text');
  expect(getComputedStyle(code, '::highlight(nd-same)').backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  expect(getComputedStyle(text, '::highlight(nd-same)').backgroundColor).toBe('rgba(0, 0, 0, 0)');
});

test('a block of Nodaic between two texts has the space of a text, and a part of a line has none', async () => {
  const screen = await render(
    <Prose size="large" compact>
      <ui.Note title="One">Text</ui.Note>
      <p>Text</p>
      <ui.Note title="Two">Text</ui.Note>
      <ui.Card>Text</ui.Card>
      <ui.Button>Save</ui.Button>
      <ui.CodeBlock code="text" />
    </Prose>,
  );
  const blocks = [...(screen.container.querySelector('.nd-prose')?.children ?? [])];
  const space = blocks.map((part) => {
    const { marginBlockStart, marginBlockEnd } = getComputedStyle(part);
    return `${marginBlockStart} ${marginBlockEnd}`;
  });
  expect(space).toEqual(['0px 10px', '10px 10px', '10px 10px', '10px 10px', '0px 0px', '10px 0px']);
});

describe('the blocks of a text', () => {
  test('facts and a list with words start at one edge', async () => {
    await page.viewport(700, 700);
    const screen = await render(
      <Prose>
        <DescriptionList items={[{ key: 'a', label: 'Branch', value: 'main' }]} />
        <DescriptionList compact items={[{ key: 'a', label: 'Branch', value: 'main' }]} />
        <List compact lines marks="word">
          <ListItem mark="High" title="First" />
          <ListItem mark="Low" title="Second" />
        </List>
      </Prose>,
    );
    const edges = [...screen.container.querySelectorAll('dd, .nd-list-body')].map(
      (part) => part.getBoundingClientRect().left,
    );
    expect(new Set(edges).size).toBe(1);
    const second = screen.container.querySelectorAll('.nd-list-item')[1];
    expect(second && getComputedStyle(second).borderTopWidth).toBe('1px');
  });

  test('a list of steps is an ordered list, and its text is 28 px after the number', async () => {
    const screen = await render(
      <List compact marks="number">
        <ListItem title="Open the file" />
        <ListItem title="Read it" />
      </List>,
    );
    const list = screen.container.querySelector('ol');
    const body = screen.container.querySelector('.nd-list-body');
    expect((body?.getBoundingClientRect().left ?? 0) - (list?.getBoundingClientRect().left ?? 0)).toBe(28);
  });

  test('a column of numbers in a ProseTable stands at the end, and dates and the first column do not', async () => {
    const screen = await render(
      <Prose>
        <ProseTable>
          <thead>
            <tr>
              {['No', 'Size', 'Day', 'Version', 'Change'].map((head) => (
                <th key={head}>{head}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ['1', '12 KB', '2026-12-30', '1.2.3', '−3 %'],
              ['2', '', '2026-12-31', '1.10.0', '+12 %'],
              ['3', '1,200.5 MB', '2026-01-02', '2.0.0', 'n/a'],
            ].map((cells) => (
              <tr key={cells[0]}>
                {cells.map((cell, index) => (
                  // oxlint-disable-next-line react/no-array-index-key -- a cell has only its place
                  <td key={index}>{cell}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </ProseTable>
      </Prose>,
    );
    for (const row of screen.container.querySelectorAll('tr'))
      expect([...row.children].map((cell) => getComputedStyle(cell).textAlign)).toEqual([
        'left',
        'right',
        'left',
        'left',
        'right',
      ]);
  });

  test('the icon of a file link with words stays at the first word', async () => {
    await page.viewport(320, 600);
    for (let words = 1; words < 12; words += 1) {
      const screen = await render(
        <Prose>
          <p>
            {'word '.repeat(words)}
            <FileLink path="src/a.ts" label="the report of the month" />
          </p>
        </Prose>,
      );
      const icon = screen.container.querySelector('.nd-file-link .nd-icon')?.getBoundingClientRect();
      const range = document.createRange();
      const text = screen.container.querySelector('.nd-file-link-piece')?.lastChild;
      if (!icon || !text) throw new Error('No link');
      range.selectNodeContents(text);
      expect(Math.abs(range.getBoundingClientRect().left - icon.right)).toBeLessThan(8);
      await screen.unmount();
    }
  });
});
