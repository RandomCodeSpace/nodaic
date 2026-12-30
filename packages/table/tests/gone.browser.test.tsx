import { expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { stay } from '../../ui/tests/gone.tsx';
import { answers } from './answer-examples.tsx';
import { parts } from './examples.tsx';
import { setLook } from './setup.ts';

test.runIf(server.browser === 'chromium')(
  'no table stays in memory after it left the page',
  async () => {
    setLook('paper', 'light');
    await page.viewport(390, 700);
    expect(await stay({ ...parts, ...answers })).toEqual([]);
  },
  60_000,
);
