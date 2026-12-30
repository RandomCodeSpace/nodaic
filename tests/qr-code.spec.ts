import { decodeQR } from 'qr/decode.js';
import { expect, test } from '@playwright/test';

// For a picture, Playwright adds a style, and the content policy refuses it in WebKit. So nothing counts the messages here:
// `docs.spec.ts` does that for the same page.
const origin = `http://localhost:${process.env['DOCS_PORT'] ?? '4181'}`;

// A screen can have more pixels than CSS knows. The tests of the components have only one pixel for each.
for (const deviceScaleFactor of [1, 1.5, 2])
  test.describe(`${String(deviceScaleFactor)} pixels for each pixel of CSS`, () => {
    test.use({ baseURL: origin, deviceScaleFactor, viewport: { width: 1400, height: 1000 } });

    test('a program reads four codes of 2,000 letters, and each square is whole', async ({ page }) => {
      await page.goto('/nodaic/components/data/qr-code/');
      const code = page.locator('.nd-qr-code[data-size="fill"]');
      await code.scrollIntoViewIfNeeded();
      // An example starts when it comes near. Before that, it is the HTML of the server, and nobody measured the place.
      await expect(code.locator('svg')).toHaveAttribute('style', /--nd-qr-width/);
      const square = await code.locator('svg').evaluate((svg) => {
        if (!(svg instanceof SVGSVGElement)) throw new Error('No code');
        return (svg.getBoundingClientRect().width / svg.viewBox.baseVal.width) * devicePixelRatio;
      });
      expect(Math.abs(square - Math.round(square))).toBeLessThan(0.001);
      expect(square).toBeGreaterThanOrEqual(2 * deviceScaleFactor - 0.001);
      const file = (await code.screenshot()).toString('base64');
      const { gray, width, height } = await page.evaluate(async (text) => {
        const bytes = Uint8Array.from(atob(text), (letter) => letter.codePointAt(0) ?? 0);
        const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
        const canvas = document.createElement('canvas');
        canvas.width = picture.width;
        canvas.height = picture.height;
        const context = canvas.getContext('2d');
        if (!context) throw new Error('No canvas');
        context.drawImage(picture, 0, 0);
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        return {
          gray: Array.from(data.filter((_, at) => at % 4 === 0)),
          width: canvas.width,
          height: canvas.height,
        };
      }, file);
      // The round corners are soft, and nothing else.
      const soft = gray.filter((value, at) => {
        const [x, y] = [at % width, Math.floor(at / width)];
        const inside = Math.min(x, y, width - x, height - y) > 12 * deviceScaleFactor;
        return inside && value !== 0 && value !== 255;
      });
      expect(soft).toHaveLength(0);
      // Four codes in two lines
      const [wide, high] = [Math.floor(width / 2), Math.floor(height / 2)];
      const texts = [0, 1, 2, 3].map((part) => {
        const data = new Uint8ClampedArray(wide * high * 4).fill(255);
        for (let y = 0; y < high; y += 1)
          for (let x = 0; x < wide; x += 1) {
            const from = (y + Math.floor(part / 2) * high) * width + x + (part % 2) * wide;
            data.fill(gray[from] ?? 255, (y * wide + x) * 4, (y * wide + x) * 4 + 3);
          }
        return decodeQR({ data, width: wide, height: high }, { timeLimit: 3000 });
      });
      expect(texts.map((text) => [text.slice(0, 4), text.length])).toEqual([
        ['1/4:', 2000],
        ['2/4:', 2000],
        ['3/4:', 2000],
        ['4/4:', 2000],
      ]);
    });
  });
