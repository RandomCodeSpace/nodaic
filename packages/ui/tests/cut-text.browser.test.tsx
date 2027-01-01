// A text that is cut in the middle.
import { beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CutText } from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};

beforeEach(async () => {
  await page.viewport(800, 600);
});

describe('CutText', () => {
  const branch = 'feature/keep-the-order-of-a-queue';
  const at = async (width: number, text = branch): Promise<void> => {
    await render(
      <p className="test-line">
        Branch <CutText>{text}</CutText> now
      </p>,
    );
    find('.nd-cut-text').style.maxInlineSize = `${String(width)}px`;
  };

  test('keeps its end, and has the complete text one time', async () => {
    await at(140);
    const parts = find('.nd-cut-text-parts');
    expect(parts.dataset['end']).toBe('-of-a-queue');
    expect(find('.nd-cut-text').getBoundingClientRect().width).toBeLessThanOrEqual(140);
    expect(parts.scrollWidth).toBeLessThanOrEqual(parts.clientWidth);
    expect(find('.test-line').textContent).toBe(`Branch ${branch} now`);
    await expectNoFaults();
  });

  test('a copy has the complete text in its line', async () => {
    await at(140);
    const range = document.createRange();
    range.selectNodeContents(find('.test-line'));
    const selection = getSelection();
    selection?.removeAllRanges();
    selection?.addRange(range);
    expect(selection?.toString().replaceAll(/\s+/g, ' ').trim()).toBe(`Branch ${branch} now`);
    expect(selection?.toString()).not.toContain('\n');
    selection?.removeAllRanges();
  });

  test('with room, it is as wide as the plain text', async () => {
    await at(600);
    const wide = find('.nd-cut-text').getBoundingClientRect();
    const range = document.createRange();
    range.selectNodeContents(find('.nd-cut-text-all'));
    expect(range.getBoundingClientRect().width).toBeCloseTo(wide.width, 0);
    expect(range.getBoundingClientRect().left).toBeCloseTo(wide.left, 0);
  });

  test('stands on the line of the words around it', async () => {
    await at(140);
    const line = find('.test-line').getBoundingClientRect().height;
    find('.test-line').textContent = 'Branch';
    expect(find('.test-line').getBoundingClientRect().height).toBe(line);
  });

  test('a short text and a text from right to left are cut at their end', async () => {
    await at(600, 'main');
    expect(document.querySelector('.nd-cut-text-parts')).toBeNull();
    await at(60, 'שלום לכל האנשים שבאו היום לבית');
    expect(document.querySelectorAll('.nd-cut-text-parts')).toHaveLength(0);
  });
});
