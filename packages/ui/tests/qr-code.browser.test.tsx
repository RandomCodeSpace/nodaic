import { decodeQR } from 'qr/decode.js';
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

/** What a camera sees: the picture of the page, and not the elements in it. A different library reads it. */
async function read(): Promise<string> {
  const text = await page.screenshot({ base64: true, save: false });
  const bytes = Uint8Array.from(atob(text), (letter) => letter.codePointAt(0) ?? 0);
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  canvas.width = picture.width;
  canvas.height = picture.height;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  context.drawImage(picture, 0, 0);
  const { data, width, height } = context.getImageData(0, 0, picture.width, picture.height);
  return decodeQR({ data, width, height }, { timeLimit: 2000 });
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
