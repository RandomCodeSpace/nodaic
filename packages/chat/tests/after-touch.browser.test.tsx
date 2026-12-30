import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { search } from '../../ui/tests/after-touch.ts';
import { finger } from '../../ui/tests/finger.ts';
import { movement } from '../../ui/tests/popups.tsx';
import './dock.css';
import './setup.ts';
import { held, scenes, selectText } from './touch-scenes.tsx';

// See the same file of ui.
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

    test.each(Object.entries(scenes))('%s', { timeout: 15_000 }, async (_, part) => {
      expect((await search(part, 'tap', 1, selectText)).join('\n')).toBe('');
    });

    test.each(Object.entries(held))('%s, after a hold', { timeout: 15_000 }, async (_, part) => {
      expect((await search(part, 'hold')).join('\n')).toBe('');
      expect(document.querySelector('[data-nd-held]')).toBeNull();
    });
  },
);
