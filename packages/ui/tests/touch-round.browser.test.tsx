// The complete round of `after-touch.ts`: a finger on the controls of all parts and of all examples of the documentation. It
// takes some minutes, so it runs only with `pnpm test:touch`. What it finds is a list to look at, and not a fault each time.
import { useState, type ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import '../../chat/src/styles.css';
import { parts as chat } from '../../chat/tests/parts.tsx';
import '../../dates/src/styles.css';
import { parts as dates } from '../../dates/tests/examples.tsx';
import '../../table/src/answer/answer.css';
import '../../table/src/styles.css';
import { parts as table } from '../../table/tests/examples.tsx';
import { search } from './after-touch.ts';
import { finger } from './finger.ts';
import { inside, parts } from './parts.tsx';
import './setup.ts';

const examples = import.meta.glob<{ default: () => ReactElement }>([
  '../../../site/examples/*/*.tsx',
  // These start late, or change the look of the page.
  '!../../../site/examples/{theme,languages,mermaid,charts,graph}/*.tsx',
]);

/** An example has no properties, so its names stay as they are. */
function Example({ show }: { show: () => ReactElement }): ReactElement {
  const [Part] = useState(() => show);
  return <Part />;
}

describe.runIf(import.meta.env['VITE_TOUCH'] && server.browser === 'chromium')(
  'a finger on each control',
  () => {
    beforeAll(async () => finger(true));
    afterAll(async () => {
      document.documentElement.removeAttribute('dir');
      await finger(false);
      await page.viewport(1024, 768);
    });

    describe.each([
      [390, 'ltr'],
      [320, 'rtl'],
    ])('%i px, %s', (width, direction) => {
      beforeAll(async () => {
        await page.viewport(width, 800);
        document.documentElement.dir = direction;
      });

      test.each<[string, ReactElement]>([
        ...Object.entries(parts),
        ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [
          name,
          around(part),
        ]),
        ...Object.entries(chat),
        ...Object.entries(table),
        ...Object.entries(dates),
      ])('%s', { timeout: 120_000 }, async (_, part) => {
        const faults = [...(await search(part, 'tap', 9)), ...(await search(part, 'hold', 3))];
        expect(faults.join('\n')).toBe('');
      });

      test.each(Object.keys(examples))('%s', { timeout: 120_000 }, async (name) => {
        const show = (await examples[name]?.())?.default;
        expect(show && (await search(<Example show={show} />, 'tap', 6)).join('\n')).toBe('');
      });
    });
  },
);
