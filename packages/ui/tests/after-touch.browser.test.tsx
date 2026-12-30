import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Dot, Tabs } from '../src/index.ts';
import { search } from './after-touch.ts';
import { finger } from './finger.ts';
import { movement } from './popups.tsx';
import './setup.ts';
import { scenes } from './touch-scenes.tsx';

// A menu that came too narrow after a hold was in no picture at rest. So a finger opens each part here, in the smallest phone,
// with long names, and from right to left. `touch-round.browser.test.tsx` does the same for all controls of all parts.
describe.runIf(server.browser === 'chromium')(
  'after a touch, nothing is outside, covered or too small',
  () => {
    beforeAll(async () => {
      await page.viewport(320, 700);
      await finger(true);
      movement('0s');
      document.documentElement.dir = 'rtl';
    });
    afterAll(async () => {
      document.documentElement.removeAttribute('dir');
      movement('');
      await finger(false);
      await page.viewport(1024, 768);
    });

    test.each(Object.entries(scenes))('%s', { timeout: 15_000 }, async (name, part) => {
      expect((await search(part, name.includes('hold') ? 'hold' : 'tap')).join('\n')).toBe('');
    });

    test('two tabs with long names and a fact at the end get shorter, and the row does not scroll', async () => {
      await page.viewport(360, 700);
      const options = ['Pick the terminals', 'Anything specific the plan needs'].map((label) => ({
        value: label,
        label,
        mark: <Dot tone="success" />,
        content: 'Text',
      }));
      await render(
        <Tabs
          fill
          label="Questions"
          end="2 of 2 questions answered"
          defaultValue={options[1]?.value}
          options={options}
        />,
      );
      const row = document.querySelector('.nd-tab-list');
      // With a scroll, the first tab lost its mark and its first letters.
      expect(row?.scrollWidth).toBe(row?.clientWidth);
      for (const label of document.querySelectorAll('.nd-tab-label'))
        expect(label.getBoundingClientRect().width).toBeGreaterThan(32);
      await page.viewport(320, 700);
    });
  },
);
