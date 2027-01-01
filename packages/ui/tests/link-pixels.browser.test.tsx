import '../src/looks/paper-fonts.css';
import '../src/looks/transit-fonts.css';
import './rooms.css';
import type { ReactElement } from 'react';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Code, FileLink, Prose, Row, RowList, Text } from '../src/index.ts';
import { setLook } from './setup.ts';

/** The same letters in both pieces, so their lowest and their highest pixels must be in the same rows. */
const path = 'xxxx/xxxx.xxx';
const link = <FileLink path={path} href="/a" />;
const plain = <FileLink path={path} plain />;

/** Many places of a page, because the height of a line decides how a browser rounds. */
function Places(): ReactElement {
  return (
    <div data-testid="places">
      {(['medium', 'large'] as const).map((size) => (
        <Prose key={size} size={size}>
          {[1, 2, 3, 4].map((n) => (
            <p key={n}>
              xx {link} xx <Code>xxxx</Code> xx {plain} xx
            </p>
          ))}
          <ul>
            {[1, 2, 3, 4].map((n) => (
              <li key={n}>
                {link} xx {plain}
              </li>
            ))}
          </ul>
        </Prose>
      ))}
      <RowList label="Files">
        <Row onClick={() => undefined}>{plain}</Row>
        <Row onClick={() => undefined}>{plain}</Row>
      </RowList>
    </div>
  );
}

/** The last row of pixels with a letter, for each text in a line. All letters are an "x", so it is the base line. */
async function faultsOfLines(): Promise<string[]> {
  const all = document.querySelector('[data-testid=places]');
  if (!all) throw new Error('No places');
  const image = new Image();
  image.src = `data:image/png;base64,${await page.screenshot({ element: all, save: false })}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [image.width, image.height];
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (!context) throw new Error('No canvas');
  context.drawImage(image, 0, 0);
  const around = all.getBoundingClientRect();
  const scale = image.width / around.width;
  const baseOf = (text: Node, from: number): number => {
    const range = document.createRange();
    range.setStart(text, from);
    range.setEnd(text, from + 2);
    const box = range.getBoundingClientRect();
    const [left = 0, top = 0, width = 0, height = 0] = [
      (box.left - around.left) * scale,
      (box.top - around.top) * scale - 2,
      box.width * scale,
      box.height * scale + 4,
    ].map(Math.round);
    const { data } = context.getImageData(left, top, width, height);
    for (let row = height - 1; row >= 0; row--) {
      const light = Array.from({ length: width }, (_, at) => {
        const place = (row * width + at) * 4;
        return (data[place] ?? 0) + (data[place + 1] ?? 0) + (data[place + 2] ?? 0);
      });
      if (Math.max(...light) - Math.min(...light) > 150) return row + top;
    }
    throw new Error('No letters');
  };
  return [...all.querySelectorAll('p, li, .nd-row')].flatMap((line, at) => {
    const texts = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
    const bases: number[] = [];
    for (let text = texts.nextNode(); text; text = texts.nextNode()) {
      const from = (text.textContent ?? '').indexOf('xx');
      if (from >= 0) bases.push(baseOf(text, from));
    }
    return new Set(bases).size === 1 ? [] : [`${String(at)}: ${bases.join(' ')}`];
  });
}

test.each(['paper', 'transit'].flatMap((look) => ['light', 'dark'].map((scheme) => ({ look, scheme }))))(
  'the letters of a sentence, of code and of both pieces of a path end in one row of pixels: $look, $scheme',
  async ({ look, scheme }) => {
    setLook(look, scheme);
    await page.viewport(700, 900);
    await render(<Places />);
    await document.fonts.ready;
    expect(document.querySelectorAll('.nd-file-link-piece').length).toBeGreaterThan(60);
    expect(await faultsOfLines()).toEqual([]);
  },
);

const colorsOf = (selector: string): Set<string> =>
  new Set([...document.querySelectorAll(selector)].map((part) => getComputedStyle(part).color));

test.each(['paper', 'transit'].flatMap((look) => ['light', 'dark'].map((scheme) => ({ look, scheme }))))(
  'the folder is quiet in a short and in a long path, and the name and the icon lead: $look, $scheme',
  async ({ look, scheme }) => {
    setLook(look, scheme);
    await page.viewport(900, 700);
    const long = 'packages/server/src/components/session-store.ts';
    await render(
      <Prose>
        <p id="links">
          <FileLink path="src/lib/app.ts" lines="2" href="/a" /> <FileLink path={long} href="/a" />
        </p>
        <p id="names">
          <FileLink path="src/lib/app.ts" plain /> <FileLink path={long} plain />
        </p>
        <span id="dim" className="test-dim" />
      </Prose>,
    );
    const [quiet] = colorsOf('#dim');
    expect(colorsOf('#links :is(.nd-file-link-quiet, .nd-file-link-folder)')).toEqual(new Set([quiet]));
    const names = colorsOf(
      '#links :is(.nd-file-link-name, .nd-file-link-lines, .nd-icon), #links .nd-file-link',
    );
    expect(names.size).toBe(1);
    expect(names).not.toContain(quiet);
    // Without a link, the complete name has the color of the text.
    expect(
      colorsOf('#names, #names :is(.nd-file-link-quiet, .nd-file-link-folder, .nd-file-link-name, .nd-icon)')
        .size,
    ).toBe(1);
  },
);

test('the space above the letters is a border, because it has whole pixels at each scale of a screen', async () => {
  await render(<Places />);
  for (const part of document.querySelectorAll('.nd-code, .nd-file-link-short')) {
    const { borderTopWidth, paddingTop } = getComputedStyle(part);
    expect([borderTopWidth, paddingTop]).toEqual(['2px', '0px']);
  }
});

const lines = (part: ReactElement | string): ReactElement => (
  <div data-testid="lines">
    <Text size="s">{part}</Text>
    <Text>{part}</Text>
    <Text size="l">{part}</Text>
    <Prose>
      <p>{part}</p>
    </Prose>
    <Prose size="large">
      <p>{part}</p>
    </Prose>
  </div>
);
const heights = (): number[] =>
  [...document.querySelectorAll('[data-testid=lines] > :not(.nd-prose), [data-testid=lines] p')].map(
    (each) => each.getBoundingClientRect().height,
  );

/** An icon of a different library, with a size and a color of its own */
const foreign = (
  <svg width="24" height="24" viewBox="0 0 24 24">
    <rect width="24" height="24" fill="#c22" />
  </svg>
);

test.each(['paper', 'transit'])(
  'the icon has 14 px in the middle of the ground, and no line becomes higher: %s',
  async (look) => {
    setLook(look, 'light');
    await page.viewport(1200, 900);
    const long = 'packages/server/src/components/session-store.ts';
    for (const icon of [undefined, foreign]) {
      const links = (
        <>
          <FileLink path="src/app.ts" href="/a" icon={icon} /> <FileLink path={long} href="/a" icon={icon} />{' '}
          <FileLink path="a.ts" label="the report" href="/a" icon={icon} />{' '}
          <FileLink path="src/app.ts" plain icon={icon} /> <FileLink path="src/app.ts" busy icon={icon} />
        </>
      );
      const screen = await render(lines('Just a text'));
      await document.fonts.ready;
      const before = heights();
      await screen.rerender(lines(links));
      // `Code` alone makes some lines half a pixel or one pixel higher, but never a link more than this.
      for (const [at, height] of heights().entries())
        expect(height - (before[at] ?? 0), String(at)).toBeLessThanOrEqual(0.51);
      const marks = [...document.querySelectorAll('.nd-file-link-icon > *')];
      expect(marks).toHaveLength(25);
      for (const mark of marks) {
        const box = mark.getBoundingClientRect();
        const ground =
          mark.closest('.nd-file-link-short, .nd-file-link-box')?.getBoundingClientRect() ?? new DOMRect();
        expect([box.width, box.height]).toEqual([14, 14]);
        const middle = box.top + box.height / 2 - ground.top - ground.height / 2;
        // The points of a file that opens stand in the middle of the small letters.
        expect(Math.abs(middle), mark.closest('[data-testid=lines] > *')?.className).toBeLessThanOrEqual(
          mark.matches('svg, .nd-icon') ? 0.75 : 2,
        );
        expect(box.top).toBeGreaterThanOrEqual(ground.top);
        expect(box.bottom).toBeLessThanOrEqual(ground.bottom);
      }
      await screen.unmount();
    }
  },
);

test('code of a text that has two lines has all corners and spaces on each line, as `Code`', async () => {
  const words = 'terminal dumb · ASCII glyphs';
  await page.viewport(190, 600);
  await render(
    <Prose>
      <p>
        <code>{words}</code>
      </p>
      <p>
        <Code>{words}</Code>
      </p>
    </Prose>,
  );
  await document.fonts.ready;
  const [own, part] = [...document.querySelectorAll('.nd-prose code')].map((code) => ({
    breaks: getComputedStyle(code).getPropertyValue('box-decoration-break'),
    old: getComputedStyle(code).getPropertyValue('-webkit-box-decoration-break'),
    pieces: [...code.getClientRects()].map(({ width }) => Math.round(width)),
  }));
  expect(own?.pieces.length).toBeGreaterThan(1);
  expect(own).toEqual(part);
  expect([own?.breaks, own?.old]).toContain('clone');
});
