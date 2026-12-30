import '../src/looks/paper-fonts.css';
import '../src/looks/transit-fonts.css';
import type { ReactElement } from 'react';
import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Code, FileLink, Prose, Row, RowList } from '../src/index.ts';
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

test('the space above the letters is a border, because it has whole pixels at each scale of a screen', async () => {
  await render(<Places />);
  for (const part of document.querySelectorAll('.nd-code, .nd-file-link-short')) {
    const { borderTopWidth, paddingTop } = getComputedStyle(part);
    expect([borderTopWidth, paddingTop]).toEqual(['2px', '0px']);
  }
});
