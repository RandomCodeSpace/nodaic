import type { ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { finger, small } from '../../ui/tests/finger.ts';
import { FileCard } from '../src/index.ts';
import { parts } from './parts.tsx';
import './setup.ts';

describe.runIf(server.browser === 'chromium')('with a finger', () => {
  beforeAll(async () => {
    await page.viewport(390, 800);
    await finger(true);
  });
  afterAll(async () => {
    await finger(false);
    await page.viewport(1024, 768);
  });

  test.each(Object.entries(parts) as [string, ReactElement][])('%s has areas of 44 px', async (_, part) => {
    await render(part);
    // The number of a source stands in a sentence.
    expect(small('.nd-source-mark')).toEqual([]);
  });

  test.each(['card', 'line', 'compact'] as const)('a file of the variant %s has 44 px', async (variant) => {
    await render(<FileCard name="report.pdf" variant={variant} href="/files/report.pdf" />);
    expect(small()).toEqual([]);
  });
});
