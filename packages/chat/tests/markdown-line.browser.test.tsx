import './markdown.css';
import './setup.ts';
import { Button, Text } from '@nodaic/ui';
import { expect, onTestFinished, test, vi } from 'vitest';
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

test('in a button, the line is one child: its words have no gap, and on a phone they wrap as words', async () => {
  const text = 'Run **all** of it in **web**, see [the docs](#a)';
  onTestFinished(() => void document.documentElement.style.removeProperty('font-size'));
  await page.viewport(900, 700);
  await render(
    <>
      <Button id="line">{markdown.line(text, undefined, true)}</Button>
      <Button id="plain">
        <span>
          Run <b>all</b> of it in <b>web</b>, see the docs
        </span>
      </Button>
    </>,
  );
  const [line, plain] = ['#line', '#plain'].map((one) => document.querySelector<HTMLElement>(one));
  if (!line || !plain) throw new Error('No button');
  const widths = (): number[] => [line, plain].map((one) => one.getBoundingClientRect().width);
  expect(line.childNodes).toHaveLength(1);
  expect(line.innerText).toBe('Run all of it in web, see the docs');
  const [own = 0, other = 0] = widths();
  expect(Math.abs(own - other)).toBeLessThan(4);
  await page.viewport(390, 700);
  document.documentElement.style.fontSize = '200%';
  // Each word is in one line.
  const words = document.createTreeWalker(line, NodeFilter.SHOW_TEXT);
  for (let node = words.nextNode(); node; node = words.nextNode())
    for (const { index, 0: word } of (node.textContent ?? '').matchAll(/\S+/g)) {
      const range = document.createRange();
      range.setStart(node, index);
      range.setEnd(node, index + word.length);
      expect(range.getClientRects(), word).toHaveLength(1);
    }
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
  await expectNoFaults();
});
