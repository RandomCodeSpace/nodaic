import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { cdp, page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  CodeBlock,
  ImageStrip,
  Prose,
  ProseTable,
  ScrollArea,
  Spinner,
  VisuallyHidden,
} from '../src/index.ts';
import './rooms.css';
import { setLook } from './setup.ts';

// Each layer of Chromium costs time in each picture, most of all on a computer without a graphics card.

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 900);
});
afterEach(() => page.viewport(1000, 700));

const next = (): Promise<unknown> => new Promise((done) => setTimeout(done, 200));

/** How many layers the browser has for the complete page. */
async function layers(): Promise<number> {
  const session = cdp();
  let count = 0;
  const hear = ({ layers: all }: { layers?: unknown[] }): void => {
    if (all) count = all.length;
  };
  session.on('LayerTree.layerTreeDidChange', hear);
  await session.send('LayerTree.enable');
  // A change of the page, so that the browser says all layers again.
  document.body.style.outline = '1px solid #0001';
  await next();
  document.body.style.outline = '';
  await next();
  await session.send('LayerTree.disable');
  session.off('LayerTree.layerTreeDidChange', hear);
  return count;
}

const rows = (columns: number): ReactElement => (
  <tbody>
    {[1, 2, 3].map((row) => (
      <tr key={row}>
        {Array.from({ length: columns }, (_, at) => (
          <td key={at}>Some words {at}</td>
        ))}
      </tr>
    ))}
  </tbody>
);
const table = (columns: number): ReactElement => <ProseTable>{rows(columns)}</ProseTable>;

const fits: [string, () => ReactElement][] = [
  ['ProseTable', () => table(3)],
  ['a table in Prose', () => <table>{rows(3)}</table>],
  ['CodeBlock', () => <CodeBlock code="const a = 1;" height="small" />],
  [
    'ScrollArea',
    () => (
      <ScrollArea label="Text" fade>
        Words
      </ScrollArea>
    ),
  ],
  ['ImageStrip', () => <ImageStrip label="Pictures" images={[{ src: 'data:,', alt: 'One' }]} />],
];
const scrolls: [string, string, () => ReactElement][] = [
  ['ProseTable', '.nd-prose-table', () => table(20)],
  ['CodeBlock', 'pre', () => <CodeBlock code={'const a = 1;\n'.repeat(90)} height="small" />],
  ['CodeBlock with lines that wrap', 'pre', () => <CodeBlock code={'a '.repeat(9000)} height="small" wrap />],
];

// A long text in a part that scrolls, as an answer in a conversation
const long = (part: ReactElement | null): ReactElement => (
  <ScrollArea label="Page" className="test-box">
    <Prose>
      {Array.from({ length: 40 }, (_, at) => (
        <p key={at}>Text</p>
      ))}
      {part}
    </Prose>
  </ScrollArea>
);

/** The movements with the scroll position of a box */
const edges = (): number =>
  document
    .getAnimations()
    .filter((one) => one instanceof CSSAnimation && one.animationName.startsWith('nd-fade')).length;

describe.runIf(server.browser === 'chromium')('a part that can scroll', () => {
  // The browser works on each of them in each picture of a scroll, also if the box around the text is the one that scrolls.
  test('has no movement for its soft edges while all of it fits', async () => {
    const wide = 'a word and '.repeat(60);
    const screen = await render(
      <Prose>
        {table(3)}
        <CodeBlock code="const a = 1;" height="small" />
        {/* So many letters could need more lines than the block has, but here they do not. */}
        <CodeBlock code={wide} height="small" wrap />
      </Prose>,
    );
    await next();
    expect(edges()).toBe(0);
    await screen.rerender(
      <Prose>
        {table(30)}
        <CodeBlock code={'const a = 1;\n'.repeat(90)} height="small" />
      </Prose>,
    );
    await expect.poll(edges).toBe(6);
  });

  test('adds no layer and no mask to a long page while all of it fits', async () => {
    const screen = await render(long(null));
    const before = await layers();
    expect(before).toBeGreaterThan(0);
    for (const [name, part] of fits) {
      await screen.rerender(
        long(
          <>
            {part()}
            {part()}
          </>,
        ),
      );
      document.querySelector('.test-box')?.scrollTo(0, 9999);
      expect(await layers(), name).toBeLessThanOrEqual(before);
      const masks = [...document.querySelectorAll('.nd-prose *')].filter(
        (one) => getComputedStyle(one).maskImage !== 'none',
      );
      expect(masks, name).toEqual([]);
    }
  });

  test.each(scrolls)('has a soft edge only at the side with more: %s', async (_, selector, part) => {
    await render(<Prose>{part()}</Prose>);
    const box = document.querySelector(selector);
    if (!box) throw new Error('No box');
    const mask = (): string => getComputedStyle(box).maskImage;
    await expect.poll(mask).toMatch(/gradient\(.*rgb\(0, 0, 0\) 0px/);
    box.scrollTo({ left: 12, top: 12 });
    // The edge gets softer with the way that the box went.
    await expect.poll(mask).toMatch(/gradient\(.*?rgb\(0, 0, 0\) (?!0px)[\d.]+px/);
    // It becomes short while it is open, for example in a wider window.
    box.replaceChildren();
    await expect.poll(mask).toBe('none');
  });
});

// `clip-path` and `overflow: hidden` are a layer for each text, and a long conversation has hundreds of them.
test('a hidden text is cut with nothing that makes a layer', async () => {
  await render(<VisuallyHidden>Only for a screen reader</VisuallyHidden>);
  const text = page.getByText('Only for a screen reader').element();
  const { clipPath, overflow, position } = getComputedStyle(text);
  expect([clipPath, overflow, position]).toEqual(['none', 'clip', 'absolute']);
  const { left, top } = text.getBoundingClientRect();
  expect(document.elementFromPoint(left, top)).not.toBe(text);
});

const Ring = ({ still }: { still: boolean }): ReactElement => (
  <div {...(still ? { 'data-nd-marks': 'still' } : {})}>
    <Spinner label="Loading" />
    <Spinner kind="dots" label="Working" />
  </div>
);
const moving = (): number =>
  document
    .getAnimations()
    .filter((one) => one.effect instanceof KeyframeEffect && one.effect.target?.closest('.nd-spinner'))
    .length;

describe('a region with still marks', () => {
  test.each(['full', 'steps', 'less'])('has no animation at all, with the motion: %s', async (motion) => {
    document.documentElement.dataset['ndMotion'] = motion;
    const screen = await render(<Ring still={false} />);
    await next();
    expect(moving()).toBeGreaterThan(0);
    await screen.rerender(<Ring still />);
    await next();
    expect(moving()).toBe(0);
    // The points are full, as without motion.
    const dot = document.querySelector('.nd-spinner-dot');
    expect(dot && getComputedStyle(dot).opacity).toBe('1');
    delete document.documentElement.dataset['ndMotion'];
  });

  test('is each part that nobody can use', async () => {
    const screen = await render(
      <div inert>
        <Ring still={false} />
      </div>,
    );
    screen.container.firstElementChild?.setAttribute('inert', '');
    await next();
    expect(moving()).toBe(0);
  });
});
