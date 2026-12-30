import type { ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Row, RowList } from '../src/index.ts';
import { finger, small } from './finger.ts';
import { inside, parts } from './parts.tsx';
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

  test.each(['tiny', 'small', 'medium', 'large'] as const)(
    'a row of the size %s is high enough',
    async (size) => {
      await render(
        <RowList label="Files">
          <Row size={size} onClick={() => undefined}>
            One
          </Row>
          <Row size={size} detail="Two lines" onClick={() => undefined}>
            Two
          </Row>
        </RowList>,
      );
      expect(small()).toEqual([]);
    },
  );

  const examples: [string, ReactElement][] = [
    ...Object.entries(parts),
    ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [name, around(part)]),
  ];
  test.each(examples)('%s has areas of 44 px', async (_, part) => {
    await render(part);
    // A button in a line of a change or of a file is as high as the line. A higher one would lie on the next line.
    expect(small('.nd-diff-add, .nd-code-view-press, .nd-code-view-gone')).toEqual([]);
  });
});
