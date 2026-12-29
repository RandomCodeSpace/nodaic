// `VITE_SHOTS=1` writes pictures of the parts, to look at them.
import './setup.ts';
import '../../ui/src/looks/paper-fonts.css';
import '../../ui/src/looks/transit-fonts.css';
import { describe, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from './setup.ts';
import { Rich } from './rich.tsx';
import { Turns, Work } from './work.tsx';

describe.runIf(import.meta.env['VITE_SHOTS'])('pictures', () => {
  test.each([
    ['paper', 'light', 820, 1000],
    ['paper', 'dark', 390, 1300],
    ['transit', 'light', 390, 1300],
    ['transit', 'dark', 820, 1000],
  ] as const)('%s %s', async (look, scheme, width, height) => {
    setLook(look, scheme);
    await page.viewport(width, height);
    const screen = await render(<Work />);
    await document.fonts.ready;
    await page.screenshot({ path: `__screenshots__/work-${look}-${scheme}.png` });
    await screen.unmount();
    await page.viewport(width, 300);
    const turns = await render(<Turns />);
    await page.screenshot({ path: `__screenshots__/turns-${look}-${scheme}.png` });
    await turns.unmount();
    await page.viewport(width, height);
    await render(<Rich />);
    await page.screenshot({ path: `__screenshots__/rich-${look}-${scheme}.png` });
  });
});
