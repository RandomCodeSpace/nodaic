import type { ReactElement } from 'react';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Banner,
  Checkbox,
  CommandPalette,
  CopyIcon,
  Dialog,
  Diff,
  IconButton,
  MoreIcon,
  Row,
  RowList,
  SearchInput,
  ShellBlock,
} from '../src/index.ts';
import { drawn, finger, small } from './finger.ts';
import { inside, parts } from './parts.tsx';
import './setup.ts';

const commands = [
  { id: 'save', label: 'Save', run: () => undefined },
  { id: 'send', label: 'Send', run: () => undefined },
];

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

  test.each(['a.css', 'the-session-store-of-the-user.test.tsx'])(
    'the controls in the head of a diff have 44 px in one line and in two: %s',
    async (path) => {
      const aside = (
        <>
          <Checkbox>Read</Checkbox>
          <IconButton size="small" label="Copy">
            <CopyIcon />
          </IconButton>
          <IconButton size="small" label="More">
            <MoreIcon />
          </IconButton>
        </>
      );
      await render(<Diff path={path} hunks={[]} aside={aside} />);
      expect(small()).toEqual([]);
      const height = document.querySelector('.nd-diff-head')?.getBoundingClientRect().height ?? 0;
      expect(height > 50).toBe(path !== 'a.css');
    },
  );

  const examples: [string, ReactElement][] = [
    ...Object.entries(parts),
    ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [name, around(part)]),
  ];
  test.each(examples)('%s has areas of 44 px', async (_, part) => {
    await render(part);
    await drawn();
    // A button in a line of a change or of a file is as high as the line. A higher one would lie on the next line.
    expect(small('.nd-diff-add, .nd-code-view-press, .nd-code-view-gone')).toEqual([]);
  });

  test('the first line of a command stands beside the middle of its button', async () => {
    await render(
      <ShellBlock entries={[{ command: 'git status' }, { command: 'word '.repeat(30), output: 'done' }]} />,
    );
    const buttons = [...document.querySelectorAll('.nd-shell-copy')];
    const lines = [...document.querySelectorAll('.nd-shell-command')];
    expect(lines).toHaveLength(2);
    for (const [at, line] of lines.entries()) {
      const height = Number.parseFloat(getComputedStyle(line).lineHeight);
      const button = buttons[at]?.getBoundingClientRect() ?? new DOMRect();
      expect(line.getBoundingClientRect().top + height / 2).toBeCloseTo(button.top + button.height / 2, 0);
    }
  });

  test('a search window is as high as what it found, with and without own rows', async () => {
    const screen = await render(
      <Dialog aria-label="Search" defaultOpen search={<SearchInput label="Search" />}>
        <RowList label="Found">
          <Row onClick={() => undefined}>One</Row>
          <Row onClick={() => undefined}>Two</Row>
        </RowList>
      </Dialog>,
    );
    const own = document.querySelector('.nd-search-window')?.getBoundingClientRect() ?? new DOMRect();
    expect(own.height).toBeLessThan(220);
    await screen.unmount();
    await render(<CommandPalette label="Search" defaultOpen options={commands} />);
    const list = document.querySelector('.nd-search-window')?.getBoundingClientRect() ?? new DOMRect();
    expect([list.top, list.left, list.width]).toEqual([own.top, own.left, own.width]);
  });

  test('a banner with one line is at most 48 px high', async () => {
    await render(
      <Banner tone="info" onOpenChange={() => undefined}>
        A new version is there
      </Banner>,
    );
    expect(document.querySelector('.nd-banner')?.getBoundingClientRect().height).toBeLessThanOrEqual(48);
    expect(small()).toEqual([]);
  });
});
