// `VITE_SHOTS=1` writes pictures of the parts, to look at them.
import './setup.ts';
import '../../ui/src/looks/paper-fonts.css';
import '../../ui/src/looks/transit-fonts.css';
import './story.css';
import type { ReactElement } from 'react';
import { describe, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Kinds, Talk } from './gallery.tsx';
import { setLook } from './setup.ts';
import { MarkdownPage } from './markdown-page.tsx';
import { Rich } from './rich.tsx';
import { Story } from './story.tsx';
import { Turns, Work } from './work.tsx';

const pages: [string, () => ReactElement, number, number][] = [
  ['talk', Talk, 1000, 1250],
  ['kinds', Kinds, 1050, 1500],
  ['work', Work, 1000, 1300],
  ['turns', Turns, 300, 300],
  ['rich', Rich, 1000, 1300],
  ['markdown', MarkdownPage, 1500, 1900],
  ['story', () => <Story />, 1000, 1000],
];

describe.runIf(import.meta.env['VITE_SHOTS'])('pictures', () => {
  test.each(
    pages.flatMap(([name, Part, wide, narrow]) =>
      (['paper', 'transit'] as const).flatMap((look) =>
        (['light', 'dark'] as const).map((scheme) => [name, Part, wide, narrow, look, scheme] as const),
      ),
    ),
  )(
    '%s',
    async (name, Part, wide, narrow, look, scheme) => {
      setLook(look, scheme);
      for (const [width, height] of [
        [1200, wide],
        [390, narrow],
      ] as const) {
        await page.viewport(width, height);
        const screen = await render(<Part />);
        await document.fonts.ready;
        await page.screenshot({ path: `__screenshots__/${name}-${look}-${scheme}-${String(width)}.png` });
        await screen.unmount();
      }
    },
    20_000,
  );
});
