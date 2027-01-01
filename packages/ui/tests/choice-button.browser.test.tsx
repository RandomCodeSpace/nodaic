// A button that shows what is chosen.
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CheckIcon, ChoiceButton, FileIcon, type ChoiceMark } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const shield: ChoiceMark = { shape: 'shield', tone: 'success', icon: <CheckIcon />, label: 'Checked' };
const circle: ChoiceMark = { shape: 'circle', tone: 'attention', icon: '!', label: 'Low ink' };
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};

beforeEach(async () => {
  await page.viewport(800, 600);
});
afterEach(() => {
  document.documentElement.dir = '';
  setLook('paper', 'light');
});

describe('ChoiceButton', () => {
  test('its name has the words and what the marks say', async () => {
    await render(
      <ChoiceButton icon={<FileIcon />} marks={[shield, circle]} detail="A4">
        Office printer
      </ChoiceButton>,
    );
    await expect
      .element(page.getByRole('button'))
      .toHaveAccessibleName(/^Office printer A4 ?, Checked, Low ink$/);
  });

  test.each(['ltr', 'rtl'])('each mark lies over the end of the one before it, %s', async (direction) => {
    document.documentElement.dir = direction;
    await render(
      <ChoiceButton icon={<FileIcon />} marks={[shield, circle]}>
        Office printer
      </ChoiceButton>,
    );
    const picture = find('.nd-marked-picture').getBoundingClientRect();
    const marks = [...document.querySelectorAll('.nd-marked-mark')].map((mark) =>
      mark.getBoundingClientRect(),
    );
    const name = find('.nd-choice-button-words').getBoundingClientRect();
    const over = (from: DOMRect | undefined, to: DOMRect | undefined): number =>
      from && to ? (direction === 'ltr' ? from.right - to.left : to.right - from.left) : Number.NaN;
    expect(over(picture, marks[0])).toBeCloseTo(5, 0);
    expect(over(marks[0], marks[1])).toBeCloseTo(4, 0);
    expect(over(marks[1], name)).toBeLessThan(0);
    // The gap is a cut in the one below, so it needs no color of the ground.
    expect(getComputedStyle(find('.nd-marked-picture')).clipPath).toMatch(/^path\(/);
  });

  test('a long name is cut, and the marks and the arrow stay', async () => {
    await render(
      <div className="test-narrow">
        <ChoiceButton icon={<FileIcon />} marks={[circle]} detail="A4">
          The printer beside the window on the second floor
        </ChoiceButton>
      </div>,
    );
    find('.test-narrow').style.inlineSize = '180px';
    const button = page.getByRole('button').element().getBoundingClientRect();
    expect(button.width).toBeLessThanOrEqual(180);
    expect(find('.nd-choice-button-arrow').getBoundingClientRect().right).toBeLessThan(button.right);
    expect(find('.nd-marked-mark').getBoundingClientRect().width).toBe(16);
  });

  test.each([
    ['ltr', 1],
    ['ltr', 2],
    ['rtl', 1],
  ])(
    'in a place that is too narrow, the picture stays whole in the button, %s, %i',
    async (direction, count) => {
      document.documentElement.dir = direction;
      await render(
        <div className="test-narrow">
          <ChoiceButton
            size="small"
            variant="quiet"
            icon={<FileIcon />}
            marks={[circle, shield].slice(0, count)}
          >
            Office printer
          </ChoiceButton>
        </div>,
      );
      const place = find('.test-narrow');
      place.style.inlineSize = '52px';
      const button = page.getByRole('button').element().getBoundingClientRect();
      expect(button.width).toBe(52);
      for (const part of document.querySelectorAll('.nd-marked-picture, .nd-marked-mark')) {
        const { left, right } = part.getBoundingClientRect();
        expect(left).toBeGreaterThanOrEqual(button.left);
        expect(right).toBeLessThanOrEqual(button.right);
      }
      const arrow = (): string => getComputedStyle(find('.nd-choice-button-arrow'), '::before').content;
      expect(arrow()).toBe('none');
      place.style.inlineSize = '90px';
      expect(arrow()).not.toBe('none');
      const end = find('.nd-choice-button-arrow').getBoundingClientRect();
      expect(end.width).toBeCloseTo(12, 1);
    },
  );

  test('in a wide button, the content stands in the middle', async () => {
    await render(
      <ChoiceButton className="test-wide" icon={<FileIcon />}>
        Printer
      </ChoiceButton>,
    );
    find('.test-wide').style.inlineSize = '300px';
    const button = page.getByRole('button').element().getBoundingClientRect();
    const [start, end] = [find('.nd-marked'), find('.nd-choice-button-arrow')].map((part) =>
      part.getBoundingClientRect(),
    );
    expect((start?.left ?? 0) - button.left).toBeCloseTo(button.right - (end?.right ?? 0), 0);
  });

  test.each([
    ['paper', 'light'],
    ['paper', 'dark'],
    ['transit', 'light'],
    ['transit', 'dark'],
  ])('has no fault: %s %s', async (look, scheme) => {
    setLook(look, scheme);
    await render(
      <ChoiceButton icon={<FileIcon />} marks={[shield, circle]} detail="A4">
        Office printer
      </ChoiceButton>,
    );
    await expectNoFaults();
  });
});
