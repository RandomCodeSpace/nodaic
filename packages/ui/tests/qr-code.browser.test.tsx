import { decodeQR } from 'qr/decode.js';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { QrCode } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(500, 500);
});

type Picture = Pick<ImageData, 'data' | 'width' | 'height'>;

/** What a camera sees: the picture of the page or of one part, and not the elements in it. */
async function pictureOf(part?: Element): Promise<Picture> {
  const options = { base64: true, save: false } as const;
  const file = await (part ? page.elementLocator(part).screenshot(options) : page.screenshot(options));
  const text = typeof file === 'string' ? file : file.base64;
  const bytes = Uint8Array.from(atob(text), (letter) => letter.codePointAt(0) ?? 0);
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.drawImage(picture, 0, 0);
  return context.getImageData(0, 0, picture.width, picture.height);
}

/** A different library reads the picture. */
async function read(part?: Element): Promise<string> {
  return decodeQR(await pictureOf(part), { timeLimit: 2000 });
}

const box = (): number[] => {
  const { width, height } = document.querySelector('.nd-qr-code')?.getBoundingClientRect() ?? new DOMRect();
  return [width, height];
};

const address = 'https://example.com/runs/1482?step=3&view=log#line-25';
/** The longest text that fits, with small letters, because these need the most room. */
const longest = { small: 180, medium: 450, large: 997 } as const;
const letters = (count: number): string => 'abcdefghij'.repeat(100).slice(0, count);

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  test.each(['small', 'medium', 'large'] as const)('a different program reads it: %s', async (size) => {
    setLook(look, scheme);
    const screen = await render(<QrCode value={address} label="Open the run" size={size} />);
    await expectNoFaults();
    expect(await read()).toBe(address);
    await screen.rerender(<QrCode value={letters(longest[size])} label="A long text" size={size} />);
    expect(await read()).toBe(letters(longest[size]));
  });
});

test('reads other letters, and has a name', async () => {
  const text = 'Grüße aus Köln, 東京 🚉';
  await render(<QrCode value={text} label="Say hello" />);
  await expect.element(page.getByRole('img', { name: 'Say hello' })).toBeVisible();
  expect(await read()).toBe(text);
});

test('a value that is too long says so, and the place keeps its size', async () => {
  for (const [size, count] of Object.entries(longest)) {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- these are the names of the sizes
    const props = { label: 'A long text', size: size as keyof typeof longest };
    const screen = await render(<QrCode {...props} value={letters(count)} />);
    const before = box();
    await screen.rerender(<QrCode {...props} value={letters(count + 1)} />);
    await expect.element(page.getByText('This text is too long for the code.')).toBeVisible();
    await expect.element(page.getByRole('img')).not.toBeInTheDocument();
    expect(box()).toEqual(before);
    await expectNoFaults();
    await screen.unmount();
  }
});

test('is complete in server HTML', () => {
  const html = renderToString(<QrCode value={address} label="Open the run" />);
  expect(html).toMatch(/<path class="nd-qr-dark nd" d="M4 4h7v1H4z/);
  expect(html).not.toContain('style=');
});

const capitals = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
/** A text of the alphanumeric set. */
const part = (number: number, count: number): string =>
  `${String(number)}/4:` +
  Array.from({ length: count - 4 }, (_, at) => capitals[(at * number * 7 + (at % 13)) % 45]).join('');
const codes = (): Element[] => [...document.querySelectorAll('.nd-qr-code')];
const drawing = (): SVGSVGElement => {
  const element = document.querySelector<SVGSVGElement>('.nd-qr-code > svg');
  if (!element) throw new Error('No code');
  return element;
};
/** The pixels of the screen for each square. */
const square = (): number =>
  (drawing().getBoundingClientRect().width / drawing().viewBox.baseVal.width) * devicePixelRatio;

/** Four codes in two columns. `left` can be a place between two pixels. */
function Four({
  width,
  left = 8,
  count = 2000,
}: Record<'width', number> & Partial<Record<'left' | 'count', number>>): ReactElement {
  return (
    <div
      ref={(element) => {
        if (!element) return;
        element.style.cssText = `position: absolute; top: 8.3px; left: ${String(left)}px; width: ${String(width)}px;
          display: grid; grid-template-columns: 1fr 1fr; gap: 10px;`;
      }}
    >
      {[1, 2, 3, 4].map((number) => (
        // A box around each one, as an application has it
        <div key={number}>
          <QrCode size="fill" value={part(number, count)} label={`Part ${String(number)}`} />
        </div>
      ))}
    </div>
  );
}

/** Pixels that are not black and not white, and rows of black pixels that are not some complete squares. */
function faultsIn({ data, width, height }: Picture, side: number): { soft: number; odd: number } {
  let soft = 0;
  let odd = 0;
  // The round corners are soft.
  for (let y = 12; y < height - 12; y += 1) {
    let run = 0;
    for (let x = 12; x < width - 12; x += 1) {
      const value = data[4 * (y * width + x)];
      if (value !== 0 && value !== 255) soft += 1;
      if (value === 0) run += 1;
      else {
        if (run % side !== 0) odd += 1;
        run = 0;
      }
    }
  }
  return { soft, odd };
}

describe('fill', () => {
  test.each([
    [610, 8, 2],
    [777.7, 8.5, 2],
    [910.3, 8.33, 3],
  ])('four codes of 2,000 letters are sharp and readable: %s px at %s px', async (width, left, side) => {
    await page.viewport(1000, 960);
    await render(<Four width={width} left={left} />);
    expect(square()).toBeCloseTo(side, 3);
    for (const [index, code] of codes().entries()) {
      const picture = await pictureOf(code);
      expect(faultsIn(picture, side)).toEqual({ soft: 0, odd: 0 });
      expect(decodeQR(picture, { timeLimit: 2000 })).toBe(part(index + 1, 2000));
    }
    await expectNoFaults();
  });

  test('follows its place, also when it becomes narrower, and the squares never get too small', async () => {
    await page.viewport(1000, 960);
    const screen = await render(<Four width={910} />);
    expect(square()).toBeCloseTo(3, 3);
    await screen.rerender(<Four width={610} />);
    await expect.poll(square).toBeCloseTo(2, 3);
    expect(box()).toEqual([300, 300]);
    // 133 squares of 2 pixels are 266 pixels.
    await screen.rerender(<Four width={541} />);
    const text = page.getByText('This place is too narrow for the code.');
    await expect.poll(() => text.elements().length).toBe(4);
    expect(document.querySelector('.nd-qr-code > svg')).toBeNull();
    expect(box()).toEqual([265.5, 265.5]);
    await expectNoFaults();
    await screen.rerender(<Four width={542} />);
    await expect.poll(() => codes().filter((code) => code.querySelector('svg')).length).toBe(4);
    expect(square()).toBeCloseTo(2, 3);
  });

  test('has one path up to version 40, and a longer text says so', async () => {
    await page.viewport(700, 700);
    const full = part(1, 4296);
    const screen = await render(<QrCode size="fill" value={full} label="A file" />);
    expect(document.querySelectorAll('.nd-qr-code path')).toHaveLength(1);
    // 177 squares and 4 on each side
    expect(drawing().getBoundingClientRect().width / Math.round(square())).toBeGreaterThanOrEqual(185);
    expect(await read(codes()[0])).toBe(full);
    await screen.rerender(<QrCode size="fill" value={`${full}A`} label="A file" />);
    await expect.element(page.getByText('This text is too long for the code.')).toBeVisible();
  });

  test('shows the code in server HTML, without a style', () => {
    const html = renderToString(<QrCode size="fill" value={address} label="Open the run" />);
    expect(html).toMatch(/viewBox="0 0 (\d+) \1"/);
    expect(html).toContain('<path');
    expect(html).not.toContain('style=');
  });
});

/** Where dark squares are, from left to right or from top to bottom, as pairs of start and end. */
const codesOn = (axis: 0 | 1): [start: number, end: number][] => {
  const path = document.querySelector('.nd-qr-dark')?.getAttribute('d') ?? '';
  const dark = new Set<number>();
  for (const [, x = '', y = '', width = ''] of path.matchAll(/M(\d+) (\d+)h(\d+)/g))
    if (axis === 1) dark.add(Number(y));
    else for (let at = 0; at < Number(width); at += 1) dark.add(Number(x) + at);
  const found: [number, number][] = [];
  for (const at of [...dark].toSorted((a, b) => a - b)) {
    const last = found.at(-1);
    if (last?.[1] === at) last[1] = at + 1;
    else found.push([at, at + 1]);
  }
  return found;
};

describe('some codes on one ground', () => {
  const values = [1, 2, 3, 4].map((number) => part(number, 400));

  test('each code has 4 empty squares of its own, and never loses a pixel of its squares for them', async () => {
    const screen = await render(<QrCode size="fill" value={values} columns={2} label="A file" />);
    const seen = new Set<number>();
    for (let width = 300; width <= 1100; width += 53) {
      await page.viewport(width, 700);
      await expect
        .poll(() => Math.round(drawing().getBoundingClientRect().width))
        .toBe(Math.floor(box()[0] ?? 0));
      const [columns, lines] = [codesOn(0), codesOn(1)];
      if (columns.length < 2) continue;
      const [first, second] = columns;
      const between = (second?.[0] ?? 0) - (first?.[1] ?? 0);
      const side = (first?.[1] ?? 0) - (first?.[0] ?? 0);
      // The same space below as beside
      expect((lines[1]?.[0] ?? 0) - (lines[0]?.[1] ?? 0)).toBe(between);
      expect(between).toBeGreaterThanOrEqual(4);
      expect(between).toBeLessThanOrEqual(8);
      const pixels = Math.floor((box()[0] ?? 0) * devicePixelRatio);
      // As large as with a shared space of 4
      expect(square(), String(width)).toBeCloseTo(Math.floor(pixels / (12 + 2 * side)), 3);
      // One more empty square has no room.
      if (between < 8) expect((8 + 2 * side + between + 1) * square()).toBeGreaterThan(pixels);
      seen.add(between);
    }
    expect(seen).toContain(8);
    await screen.unmount();
  });

  test('in server HTML, all of them have their space, and a different program reads each one', async () => {
    const html = renderToString(<QrCode size="fill" value={values} columns={2} label="A file" />);
    const side = Number(/viewBox="0 0 (\d+) /.exec(html)?.[1]);
    await page.viewport(900, 900);
    await render(<QrCode size="fill" value={values} columns={2} label="A file" />);
    const [first, second] = codesOn(0);
    expect(side).toBe((second?.[1] ?? 0) + 4);
    const picture = await pictureOf(document.querySelector('.nd-qr-code') ?? undefined);
    const scale = picture.width / drawing().viewBox.baseVal.width;
    const start = drawing().viewBox.baseVal.x;
    const cut = (x: number, y: number): Picture => {
      const size = Math.round(((first?.[1] ?? 0) - (first?.[0] ?? 0) + 8) * scale);
      const [left, top] = [Math.round((x - 4 - start) * scale), Math.round((y - 4 - start) * scale)];
      const data = new Uint8ClampedArray(size * size * 4).fill(255);
      for (let line = 0; line < size; line += 1) {
        const from = ((top + line) * picture.width + left) * 4;
        data.set(picture.data.subarray(from, from + size * 4), line * size * 4);
      }
      return { data, width: size, height: size };
    };
    const at = [first?.[0] ?? 0, second?.[0] ?? 0];
    const texts = at.flatMap((y) => at.map((x) => decodeQR(cut(x, y), { timeLimit: 2000 })));
    expect(texts).toEqual(values);
  });
});
