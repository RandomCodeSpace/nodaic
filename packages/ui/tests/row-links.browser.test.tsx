import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Heading, List, ListItem, RowLinks, type RowLink } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const chromium = navigator.userAgent.includes('Chrome');

beforeEach(async () => {
  await page.viewport(600, 700);
  // The mouse of an earlier test can be over a row.
  await userEvent.hover(document.documentElement, { position: { x: 595, y: 695 } });
  setLook('paper', 'light');
});
afterEach(() => document.documentElement.removeAttribute('dir'));

const names = ['a', 'b', 'c', 'd'] as const;
type Name = (typeof names)[number];
const first: readonly RowLink<Name>[] = [
  { from: 'a', to: 'c' },
  { from: 'b', to: 'd', tone: 'warning' },
];

function Tasks({
  links = first,
  text,
  rows = names,
}: {
  links?: readonly RowLink<Name>[];
  text?: Partial<Record<Name, string>>;
  rows?: readonly Name[];
}): ReactElement {
  return (
    <RowLinks rows={names} links={links}>
      <Heading level={3}>Now</Heading>
      <List>
        {rows.map((name) => (
          <ListItem
            key={name}
            data-row={name}
            title={`Task ${name}`}
            actions={<button type="button">Open {name}</button>}
          >
            {text?.[name]}
          </ListItem>
        ))}
      </List>
    </RowLinks>
  );
}

const all = (selector: string): Element[] => [...document.querySelectorAll(selector)];
const paths = (kind: string, strong = false): string =>
  all(`.nd-row-links-layer${strong ? '[data-strong]' : ':not([data-strong])'} .nd-row-links-${kind}`)
    .map((path) => path.getAttribute('d'))
    .join('');
/** The heights of the points of the arrows in the page */
const tips = (): number[] => {
  const top = all('.nd-row-links-lines')[0]?.getBoundingClientRect().top ?? 0;
  return [...paths('arrow').matchAll(/M[\d.]+ ([\d.]+)L/g)].map(([, y]) => Number(y) + top);
};
const lineOf = (name: Name): number => {
  const title = all(`[data-row="${name}"] .nd-list-title`)[0]?.getBoundingClientRect();
  return title ? title.top + title.height / 2 : 0;
};

const left = (): number => all('[data-row="a"]')[0]?.getBoundingClientRect().left ?? 0;
const quiet = (): boolean => document.querySelector('.nd-row-links-lines[data-quiet]') !== null;
const media = async (options: object): Promise<void> => {
  await cdp().send('Emulation.setEmulatedMedia', options);
};

test('an arrow is at the first line of its row, also after a row before it got higher', async () => {
  const screen = await render(<Tasks />);
  const check = (): void => {
    const found = tips();
    expect(Math.abs((found[0] ?? 0) - lineOf('c'))).toBeLessThan(3);
    expect(Math.abs((found[1] ?? 0) - lineOf('d'))).toBeLessThan(3);
  };
  check();
  const before = lineOf('c');
  await screen.rerender(<Tasks text={{ b: 'Many words in a row. '.repeat(20) }} />);
  expect(lineOf('c')).toBeGreaterThan(before + 20);
  await expect.poll(() => Math.abs((tips()[0] ?? 0) - lineOf('c'))).toBeLessThan(3);
  check();
});

test('the application draws a row higher without the part, and the lines follow', async () => {
  await render(<Tasks />);
  const row = document.querySelector<HTMLElement>('[data-row="a"]');
  if (!row) throw new Error('No row');
  row.style.blockSize = '200px';
  await expect.poll(() => Math.abs((tips()[0] ?? 0) - lineOf('c'))).toBeLessThan(3);
});

test('without links there is no gutter, and the server knows the gutter', async () => {
  const html = renderToString(<Tasks />);
  expect(html).toContain('data-lanes="2"');
  expect(html).not.toMatch(/\sstyle=/);
  const screen = await render(<Tasks links={[]} />);
  const plain = left();
  expect(document.querySelector('svg.nd-row-links-lines')).toBeNull();
  await screen.rerender(<Tasks />);
  expect(left() - plain).toBe(29);
});

test('the pointer and the focus make the lines of a row strong', async () => {
  await render(<Tasks />);
  expect(quiet()).toBe(false);
  await userEvent.hover(page.getByText('Task a'));
  await expect.poll(quiet).toBe(true);
  expect(paths('arrow', true).match(/M/g)).toHaveLength(1);
  await userEvent.hover(page.getByText('Now'));
  await expect.poll(quiet).toBe(false);
  await userEvent.keyboard('{Tab}');
  document.querySelector<HTMLElement>('[data-row="b"] button')?.focus();
  await expect.poll(quiet).toBe(true);
  expect(all('[data-strong] [data-tone="warning"]')).toHaveLength(1);
  document.querySelector<HTMLElement>('[data-row="b"] button')?.blur();
  await expect.poll(quiet).toBe(false);
});

test('a row that is gone, a circle, equal links and a link to itself do not break the page', async () => {
  const links = [
    { from: 'a', to: 'b' },
    { from: 'b', to: 'a' },
    { from: 'a', to: 'b' },
    { from: 'c', to: 'c' },
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the test is for a wrong key
    { from: 'a', to: 'gone' as Name },
    { from: 'a', to: 'd' },
  ] satisfies RowLink<Name>[];
  const screen = await render(<Tasks links={links} rows={['a', 'b', 'c']} />);
  expect(paths('arrow').match(/M/g)).toHaveLength(2);
  await screen.rerender(<Tasks links={links} />);
  await expect.poll(() => paths('arrow').match(/M/g)?.length).toBe(3);
});

test('from right to left, the gutter is at the right', async () => {
  document.documentElement.dir = 'rtl';
  await render(<Tasks />);
  const row = all('[data-row="c"]')[0]?.getBoundingClientRect();
  for (const arrow of all('.nd-row-links-arrow'))
    expect(arrow.getBoundingClientRect().left).toBeGreaterThanOrEqual(row?.right ?? Infinity);
});

test.each([
  ['paper', 'curve', 'Q'],
  ['transit', 'metro', 'L'],
])('%s has its own form of the lines', async (look, kind, bend) => {
  setLook(look, 'light');
  await render(<Tasks />);
  const shown = ['curve', 'metro'].filter((form) =>
    all(`.nd-row-links-${form}`).every((path) => getComputedStyle(path).display !== 'none'),
  );
  expect(shown).toEqual([kind]);
  expect(paths(kind)).toContain(bend);
});

test('a list in a row keeps its own lines', async () => {
  await render(
    <RowLinks rows={['a', 'b']} links={[{ from: 'a', to: 'b' }]}>
      <List>
        <ListItem data-row="a" title="Outer a">
          <RowLinks rows={['b', 'a']} links={[{ from: 'b', to: 'a' }]}>
            <List>
              <ListItem data-row="b" title="Inner b" />
              <ListItem data-row="a" title="Inner a" />
            </List>
          </RowLinks>
        </ListItem>
        <ListItem data-row="b" title="Outer b" />
      </List>
    </RowLinks>,
  );
  const outer = page.getByText('Outer b').element().getBoundingClientRect();
  const arrows = all('.nd-row-links-arrow').map((arrow) => arrow.getBoundingClientRect());
  expect(arrows.some((arrow) => arrow.top > outer.top && arrow.bottom < outer.bottom + 1)).toBe(true);
});

const lists = (): ReactElement => (
  <>
    {[1, 2, 3].map((key) => (
      <Tasks key={key} links={first.map(({ from, to, tone = 'neutral' }) => ({ from, to, tone }))} />
    ))}
  </>
);
const frames = (): Promise<unknown> =>
  new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));

test('a new array with the same content draws nothing again, and all lists share one observer', async () => {
  const observers = vi.spyOn(globalThis, 'ResizeObserver');
  const screen = await render(lists());
  await frames();
  const changes = vi.fn<() => void>();
  const watcher = new MutationObserver(changes);
  watcher.observe(screen.container, { subtree: true, attributeFilter: ['d'], childList: true });
  await screen.rerender(lists());
  await frames();
  watcher.disconnect();
  expect(changes).not.toHaveBeenCalled();
  expect(paths('curve')).not.toBe('');
  expect(observers.mock.calls.length).toBeLessThanOrEqual(1);
  observers.mockRestore();
});

test('at 320 px, five lanes stay in the page', async () => {
  await page.viewport(320, 700);
  const rows = Array.from({ length: 14 }, (_, index) => index);
  await render(
    <RowLinks rows={rows} links={rows.slice(0, 7).map((from) => ({ from, to: 13 - from }))}>
      <List>
        {rows.map((row) => (
          <ListItem key={row} data-row={row} title={`internationalization ${String(row)}`} />
        ))}
      </List>
    </RowLinks>,
  );
  expect(all('[data-lanes="5"]')).toHaveLength(1);
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(320);
  const edge = Math.min(...all('.nd-row-links-curve').map((path) => path.getBoundingClientRect().left));
  expect(edge).toBeGreaterThanOrEqual(0);
  await expectNoFaults();
});

test.runIf(chromium)(
  'with the colors of the system the lines show, and on paper only the words',
  async () => {
    await render(<Tasks />);
    try {
      await media({ features: [{ name: 'forced-colors', value: 'active' }] });
      const colors = new Set(all('.nd-row-links-tone').map((tone) => getComputedStyle(tone).stroke));
      expect(colors.size).toBe(1);
      await media({ media: 'print', features: [] });
      expect(getComputedStyle(all('.nd-row-links-lines')[0] ?? document.body).display).toBe('none');
      expect(left()).toBeLessThan(10);
    } finally {
      await media({ media: '', features: [] });
    }
  },
);

test.runIf(chromium)('a tap shows the lines of a row, and a second tap all lines', async () => {
  await render(<Tasks />);
  const row = all('[data-row="a"]')[0];
  const tap = (): boolean | undefined =>
    row?.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerType: 'touch' }));
  tap();
  await expect.poll(() => document.querySelector('[data-quiet]')).not.toBeNull();
  tap();
  await expect.poll(() => document.querySelector('[data-quiet]')).toBeNull();
});
