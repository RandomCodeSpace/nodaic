import './markdown.css';
import './setup.ts';
import { Text } from '@nodaic/ui';
import { expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { markdown, markdownWith } from '../src/markdown.ts';
import { expectNoFaults, setLook } from './setup.ts';

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('a line stays one line, with the size of its text: %s, %s', async (look, scheme) => {
  setLook(look, scheme);
  await render(
    <div className="markdown-page">
      <Text>Only words</Text>
      <Text>{markdown.line('With `code`, **bold** words and [a link](#a)')}</Text>
    </div>,
  );
  const [plain, own] = [...(document.querySelector('.markdown-page')?.children ?? [])];
  expect(own?.children).toHaveLength(3);
  // Code has a different font. In Firefox and WebKit, it makes each line half a pixel higher.
  const [low = 0, high = 0] = [plain, own].map((one) => one?.getBoundingClientRect().height);
  expect(Math.abs(high - low)).toBeLessThan(1);
  const strong = document.querySelector('strong');
  expect(Number(getComputedStyle(strong ?? document.body).fontWeight)).toBeGreaterThan(500);
  expect(getComputedStyle(strong ?? document.body).fontSize).toBe(
    getComputedStyle(own ?? document.body).fontSize,
  );
  await expectNoFaults();
});

test('a rule opens something, and the same line does not draw again', async () => {
  const opened = vi.fn<() => void>();
  const code = vi.fn<() => { kind: 'link'; onOpen: () => void }>(() => ({ kind: 'link', onOpen: opened }));
  const { line } = markdownWith({ code });
  const { rerender } = await render(<Text>{line('See `a`')}</Text>);
  await userEvent.click(page.getByRole('button', { name: 'a' }));
  expect(opened).toHaveBeenCalledOnce();
  await rerender(<Text>{line('See `a`')}</Text>);
  expect(code).toHaveBeenCalledOnce();
});
