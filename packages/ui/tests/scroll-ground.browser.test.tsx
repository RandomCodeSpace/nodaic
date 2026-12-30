import { expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CodeView, Diff, Dialog } from '../src/index.ts';
import { parts } from './parts.tsx';
import { setLook } from './setup.ts';

/** How closed the ground of an element is, from 0 to 1. */
const closed = (element: Element | null): number => {
  if (!element) return -1;
  const numbers = getComputedStyle(element).backgroundColor.match(/[\d.]+/g) ?? [];
  return Number(numbers[3] ?? 1);
};
const hunks = [{ oldStart: 1, newStart: 1, lines: [{ kind: 'added', text: 'a' } as const] }];

/** Without it, a browser on a computer without a graphics card draws the complete page again for each step. */
test('a part that scrolls and holds much has a closed ground, also in a panel', async () => {
  setLook('paper', 'light');
  await page.viewport(1200, 700);
  await render(
    <>
      <Diff path="a.ts" hunks={hunks} scroll="box" variant="plain" />
      <CodeView label="a.ts" code={['a']} variant="plain" />
      <Dialog title="Window" defaultOpen>
        Text
      </Dialog>
    </>,
  );
  for (const part of ['.nd-diff-view', '.nd-code-view-box', '.nd-body'])
    expect(closed(document.querySelector(part)), part).toBe(1);
});

test('the columns of a page have a closed ground', async () => {
  setLook('paper', 'light');
  await page.viewport(1400, 700);
  const columns = [
    [parts.Shell, ['.nd-shell-main', '.nd-shell-rail']],
    [parts.Workspace, ['.nd-workspace-main', '.nd-workspace-scroll']],
  ] as const;
  for (const [part, names] of columns) {
    const screen = await render(part);
    for (const name of names) expect(closed(document.querySelector(name)), name).toBe(1);
    await screen.unmount();
  }
});
