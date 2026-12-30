import { expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { stay } from '../../ui/tests/gone.tsx';

import { parts } from './examples.tsx';
import { setLook } from './setup.ts';

test.runIf(server.browser === 'chromium')(
  'no field stays in memory after it left the page',
  async () => {
    setLook('paper', 'light');
    await page.viewport(390, 700);
    expect(await stay(parts)).toEqual([]);
  },
  60_000,
);
