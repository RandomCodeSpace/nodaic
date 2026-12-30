import { expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { stay } from '../../ui/tests/gone.tsx';

import { kinds, parts } from './parts.tsx';
import { setLook } from '../../ui/tests/setup.ts';
import '../src/styles.css';

test.runIf(server.browser === 'chromium')(
  'no part stays in memory after it left the page',
  async () => {
    setLook('paper', 'light');
    await page.viewport(390, 700);
    expect(await stay({ ...parts, ...kinds }, 250)).toEqual([]);
  },
  60_000,
);
