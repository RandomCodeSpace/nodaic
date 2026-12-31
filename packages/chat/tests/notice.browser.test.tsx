import './setup.ts';
import { Button, CopyIcon } from '@nodaic/ui';
import { afterEach, expect, onTestFinished, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { drawn, finger, small } from '../../ui/tests/finger.ts';
import { Notice } from '../src/index.ts';

const boxOf = (selector: string): DOMRect => {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found.getBoundingClientRect();
};

afterEach(() => page.viewport(1000, 700));

test.each([
  [390, true],
  [800, false],
])('in %i px, the buttons are below the words: %s', async (width, below) => {
  await page.viewport(width, 700);
  await render(
    <Notice
      icon={<CopyIcon />}
      actions={
        <>
          <Button size="small">Try it again</Button>
          <Button size="small">Open the settings</Button>
        </>
      }
    >
      The connection was away for 2 minutes.
    </Notice>,
  );
  const words = boxOf('.nd-work-title');
  const buttons = boxOf('.nd-notice-actions');
  expect(buttons.top >= words.bottom).toBe(below);
  expect(words.width).toBeGreaterThan(200);
  if (below) expect(buttons.left).toBeCloseTo(words.left, 0);
});

const words = 'The conversation was long, so the assistant made it shorter for the next question.';
test.each(['ltr', 'rtl'])(
  'the arrow stands behind the last word, also in the second line: %s',
  async (dir) => {
    document.documentElement.dir = dir;
    onTestFinished(() => document.documentElement.removeAttribute('dir'));
    await page.viewport(390, 700);
    await render(
      <Notice time="11:25" detail="The last 40 messages">
        {words}
      </Notice>,
    );
    const text = document.createRange();
    const [node] = document.querySelector('.nd-work-title')?.childNodes ?? [];
    if (!node) throw new Error('No words');
    text.selectNodeContents(node);
    const lines = [...text.getClientRects()];
    const last = lines.at(-1);
    const arrow = boxOf('.nd-notice-arrow');
    if (!last) throw new Error('No line');
    expect(new Set(lines.map(({ top }) => top)).size).toBeGreaterThan(1);
    const away = dir === 'rtl' ? last.left - arrow.right : arrow.left - last.right;
    expect(away).toBeGreaterThan(3);
    expect(away).toBeLessThan(12);
    expect(arrow.top + arrow.height / 2).toBeGreaterThan(last.top);
    expect(arrow.top + arrow.height / 2).toBeLessThan(last.bottom);
    // The box of the words has the room for it.
    expect(arrow.right).toBeLessThanOrEqual(boxOf('.nd-work-line').right);
  },
);

test.runIf(navigator.userAgent.includes('Chrome'))(
  'a finger has 44 px for the tiny buttons of a notice, and they do not get higher',
  async () => {
    await page.viewport(390, 700);
    const notices = (
      <>
        {[1, 2].map((key) => (
          <Notice
            key={key}
            actions={
              <>
                <Button size="tiny">Try again</Button>
                <Button size="tiny">Dismiss</Button>
              </>
            }
          >
            The connection was away for 2 minutes.
          </Notice>
        ))}
      </>
    );
    await render(notices);
    await finger(true);
    onTestFinished(() => finger(false));
    await drawn();
    expect(small()).toEqual([]);
    expect(boxOf('.nd-notice-actions').height).toBe(24);
  },
);
