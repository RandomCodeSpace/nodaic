import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { ColorChoice, Field, FileIcon, IconChoice } from '../src/index.ts';
import { finger, small } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

const names = Array.from({ length: 19 }, (_, at) => `Icon ${String(at + 1)}`);
const icons = [
  { value: '' as const, label: 'No icon' },
  ...names.map((label, at) => ({ value: `i${String(at + 1)}`, label, icon: <FileIcon /> })),
];
const few = [
  { value: '', label: 'No icon' },
  { value: 'file', label: 'File', icon: <FileIcon /> },
  { value: 'party', label: 'Party', text: '🎉' },
  { value: 'ab', label: 'The letters AB', text: 'AB', disabled: true },
  { value: 'w', label: 'The letter W', text: 'W' },
] as const;

function Few({ change }: { change?: (value: string) => void }): ReactElement {
  return (
    <form>
      <IconChoice label="Icon" name="icon" defaultValue="file" options={few} onValueChange={change} />
      <button type="reset">Reset</button>
    </form>
  );
}

const radio = (name: string) => page.getByRole('radio', { name, exact: true });
const value = (): unknown => new FormData(document.querySelector('form') ?? undefined).get('icon');
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const boxes = (selector: string): DOMRect[] =>
  [...document.querySelectorAll(selector)].map((element) => element.getBoundingClientRect());
/** The marks with a line around them. */
const ringed = (): (string | null | undefined)[] =>
  [...document.querySelectorAll('.nd-mark')]
    .filter((mark) => getComputedStyle(mark).outlineColor !== 'rgba(0, 0, 0, 0)')
    .map((mark) => mark.querySelector('.nd-hidden')?.textContent);
/** How many marks each line has. */
const lines = (): number[] => {
  const tops = boxes('.nd-mark-option').map(({ top }) => Math.round(top));
  return [...new Set(tops)].map((top) => tops.filter((one) => one === top).length);
};
const wide = (width: number) => (element: HTMLElement | null) => {
  if (element) element.style.width = `${String(width)}px`;
};

const family = (part: string): unknown[] => {
  const [first, second] = boxes(`${part} .nd-mark`);
  const { outlineWidth, outlineOffset, outlineColor } = getComputedStyle(find(`${part} .nd-mark`));
  const space = Math.round((second?.left ?? 0) - (first?.right ?? 0));
  return [outlineWidth, outlineOffset, outlineColor, space, Math.round(first?.left ?? -1)];
};
const grounds = (): string[] =>
  [...document.querySelectorAll('.nd-mark')].map((mark) => getComputedStyle(mark).backgroundColor);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 600);
  await userEvent.hover(document.documentElement, { position: { x: 690, y: 590 } });
});
afterEach(() => document.documentElement.removeAttribute('dir'));

test('a press and the keys choose an icon, also none, and a form has it', async () => {
  const change = vi.fn<(value: string) => void>();
  await render(<Few change={change} />);
  await expect.element(page.getByRole('radiogroup', { name: 'Icon' })).toBeVisible();
  expect(ringed()).toEqual(['File']);
  await page.getByTitle('Party').click();
  expect(value()).toBe('party');
  await expect.poll(ringed).toEqual(['Party']);
  radio('Party').element().focus();
  // The next one is off, so the key goes over it.
  await userEvent.keyboard('{ArrowRight}');
  await expect.element(radio('The letter W')).toBeChecked();
  await expect.element(radio('The letters AB')).toBeDisabled();
  await page.getByTitle('No icon').click();
  expect(value()).toBe('');
  await expect.element(radio('No icon')).toBeChecked();
  expect(change.mock.calls).toEqual([['party'], ['w'], ['']]);
  await page.getByRole('button', { name: 'Reset' }).click();
  await expect.poll(value).toBe('file');
});

test('from right to left, the first icon is at the right, and the keys follow', async () => {
  document.documentElement.dir = 'rtl';
  await render(<Few />);
  const [first, second] = boxes('.nd-mark');
  expect(first?.left).toBeGreaterThan(second?.left ?? Infinity);
  expect((first?.right ?? 0) - 6).toBeCloseTo(find('.nd-icon-choice').getBoundingClientRect().right, 0);
  radio('File').element().focus();
  await userEvent.keyboard('{ArrowLeft}');
  await expect.element(radio('Party')).toBeChecked();
});

describe('the grid', () => {
  test.each([
    [700, [10, 10]],
    [440, [10, 10]],
    [306, [10, 10]],
    [305, [5, 5, 5, 5]],
    [146, [5, 5, 5, 5]],
    [145, [4, 4, 4, 4, 4]],
    [100, [3, 3, 3, 3, 3, 3, 2]],
  ])('in %s px', async (width, wanted) => {
    await render(
      <div ref={wide(width)}>
        <IconChoice label="Icon" options={icons} defaultValue="i3" />
      </div>,
    );
    expect(lines()).toEqual(wanted);
    // No icon goes out of the place, and nothing scrolls to the side.
    const place = find('.nd-icon-choice').getBoundingClientRect();
    const marks = boxes('.nd-icon-mark > .nd-icon');
    expect(Math.min(...marks.map(({ left }) => left))).toBeCloseTo(place.left, 0);
    expect(Math.max(...marks.map(({ right }) => right))).toBeLessThanOrEqual(place.right + 0.5);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(700);
  });
});

test('the arrow keys go in two directions', async () => {
  await render(<IconChoice label="Icon" options={icons} defaultValue="i3" />);
  radio('Icon 3').element().focus();
  const press = async (key: string, wanted: string): Promise<void> => {
    await userEvent.keyboard(`{${key}}`);
    await expect.element(radio(wanted)).toBeChecked();
    await expect.element(radio(wanted)).toHaveFocus();
  };
  await press('ArrowDown', 'Icon 13');
  await press('ArrowDown', 'Icon 13');
  await press('ArrowRight', 'Icon 14');
  await press('ArrowUp', 'Icon 4');
  await press('ArrowLeft', 'Icon 3');
});

test('is one family with ColorChoice: the ring, the space between two marks and the start', async () => {
  await render(
    <>
      <ColorChoice
        label="Color"
        defaultValue="a"
        options={[
          { value: 'a', label: 'Blue', series: 1 },
          { value: 'b', label: 'Green', series: 3 },
        ]}
      />
      <IconChoice label="Icon" options={few} defaultValue="" />
    </>,
  );
  expect(family('.nd-icon-choice')).toEqual(family('.nd-color-choice'));
});

test('an icon of any library has 18 px, and an option 30 px', async () => {
  const drawing = <svg viewBox="0 0 512 512" width="300" height="300" />;
  await render(
    <IconChoice
      label="Icon"
      options={[
        { value: 'a', label: 'Own', icon: <FileIcon /> },
        { value: 'b', label: 'Other', icon: drawing },
      ]}
    />,
  );
  expect(boxes('.nd-icon-mark > :is(svg, .nd-icon)').map(({ width, height }) => [width, height])).toEqual([
    [18, 18],
    [18, 18],
  ]);
  expect(boxes('.nd-mark-option').map(({ width, height }) => [width, height])).toEqual([
    [30, 30],
    [30, 30],
  ]);
  await expectNoFaults();
});

test('only the chosen icon and the one below the pointer have a ground', async () => {
  const none = 'rgba(0, 0, 0, 0)';
  const withGround = (): number[] => grounds().flatMap((ground, at) => (ground === none ? [] : [at]));
  await render(<IconChoice label="Icon" options={few} defaultValue="file" />);
  expect(withGround()).toEqual([1]);
  await userEvent.hover(page.getByTitle('Party'));
  await expect.poll(withGround).toEqual([1, 2]);
  // The ground is enough. A line is for the chosen one.
  expect(getComputedStyle(find('[title="Party"]')).outlineColor).toBe(none);
  await userEvent.hover(page.getByTitle('The letters AB'), { force: true });
  await expect.poll(withGround).toEqual([1]);
});

test('a Field gives it a hint and an error', async () => {
  await render(
    <Field label="Icon" hint="It shows in the list." error="Select an icon.">
      <IconChoice options={few} />
    </Field>,
  );
  const group = page.getByRole('radiogroup', { name: 'Icon' });
  await expect.element(group).toHaveAccessibleDescription(/Select an icon\..*It shows in the list\./);
  await expect.element(group).toHaveAttribute('aria-invalid', 'true');
  await expectNoFaults();
});

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('has no fault: %s %s', async (look, scheme) => {
  setLook(look, scheme);
  await render(<IconChoice label="Icon" options={few} defaultValue="w" />);
  await expectNoFaults();
});

test.runIf(navigator.userAgent.includes('Chrome'))(
  'a finger has 44 px, and the lines stay complete',
  async () => {
    await finger(true);
    onTestFinished(() => finger(false));
    const screen = await render(
      <div ref={wide(440)}>
        <IconChoice label="Icon" options={icons} />
      </div>,
    );
    expect(small()).toEqual([]);
    expect(new Set(boxes('.nd-mark-option').flatMap(({ width, height }) => [width, height]))).toEqual(
      new Set([44]),
    );
    expect(lines()).toEqual([10, 10]);
    await screen.rerender(
      <div ref={wide(358)}>
        <IconChoice label="Icon" options={icons} />
      </div>,
    );
    await expect.poll(lines).toEqual([5, 5, 5, 5]);
  },
);

test('is complete in server HTML, without a style', () => {
  const html = renderToString(<IconChoice label="Icon" options={few} defaultValue="ab" />);
  expect(html.match(/type="radio"/g)).toHaveLength(5);
  expect(html).toMatch(/checked=""[^>]*value="ab"|value="ab"[^>]*checked=""/);
  expect(html).not.toContain('style=');
});
