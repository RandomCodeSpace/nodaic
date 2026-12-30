import type { ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { drawn, finger, small } from '../../ui/tests/finger.ts';
import { IconButton } from '@nodaic/ui';
import { FileCard, TurnLine } from '../src/index.ts';
import { parts } from './parts.tsx';
import './setup.ts';

/** Where the first button is: from the start of its row, and from the end of the words. */
const edge = (): number[] => {
  const row = document.querySelector('.nd-turn-row')?.getBoundingClientRect().left ?? 0;
  const words = document.querySelector('.nd-turn-text')?.getBoundingClientRect().right;
  const button = document.querySelector('button')?.getBoundingClientRect().left ?? 0;
  return [Math.round(button - row), Math.round(button - (words ?? row))];
};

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
    await drawn();
    // The number of a source stands in a sentence.
    expect(small('.nd-source-mark')).toEqual([]);
  });

  test.each(['card', 'line', 'compact'] as const)('a file of the variant %s has 44 px', async (variant) => {
    await render(<FileCard name="report.pdf" variant={variant} href="/files/report.pdf" />);
    expect(small()).toEqual([]);
  });

  test('the buttons of a turn stand directly after a line that does not fold, or at the edge without a line', async () => {
    const copy = <IconButton label="Copy">c</IconButton>;
    const screen = await render(<TurnLine time="7m" mainAction={copy} />);
    expect(edge()[1]).toBeLessThanOrEqual(8);
    await screen.rerender(<TurnLine mainAction={copy} />);
    expect(edge()).toEqual([0, 0]);
  });
});
