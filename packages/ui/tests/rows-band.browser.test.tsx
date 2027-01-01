import type { ReactElement } from 'react';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Code, Rows, RowsBand, type RowItem, type RowsBandItem } from '../src/index.ts';
import './rows-band.css';
import { expectNoFaultsInAnyLook, setLook } from './setup.ts';

const nothing = (): void => undefined;
const rows: RowItem[] = Array.from({ length: 30 }, (_, at) => ({
  id: `r${String(at)}`,
  title: `Row ${String(at)}`,
  tile: { text: 'A', series: 1 },
  detail: 'gateway',
  wide: { lines: ['Which queue may stop', 'The old one'], end: ['+4', '2 files'] },
}));
const next: RowsBandItem[] = [
  {
    id: 'check',
    title: 'Check of the parts',
    tile: { text: 'G', series: 2 },
    detail: 'gateway',
    beside: 'Thu 01:42',
    end: 'in 15 h',
  },
  {
    id: 'links',
    title: 'Check of the links',
    detail: 'notes',
    beside: 'Sat 10:30',
    end: 'in 3 days',
    href: '#links',
  },
];

function Page({
  wide,
  width,
  onOpen = nothing,
  count = rows.length,
}: {
  wide: number;
  width: number;
  count?: number;
  onOpen?: (id: string) => void;
}): ReactElement {
  return (
    <div className="rows-band-page" data-width={width} data-wide={wide}>
      <Rows
        label="Work"
        rows={rows.slice(0, count)}
        wide={wide}
        onOpen={nothing}
        buttonsOf={() => [{ value: 'go', label: 'Go' }]}
      />
      <RowsBand label="Next" rows={next} wide={wide} onOpen={onOpen} />
    </div>
  );
}
function Band({ onOpenAll }: { onOpenAll?: () => void }): ReactElement {
  return (
    <div className="rows-band-page" data-width="1000">
      <RowsBand label="Next" rows={next} wide={320} onOpen={nothing} onOpenAll={onOpenAll} />
    </div>
  );
}
const box = (selector: string): DOMRect => {
  const found = document.querySelector(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found.getBoundingClientRect();
};

/** Where the words of the label are, and the parts around them. */
const labelAt = (): number[] => {
  const range = document.createRange();
  range.selectNodeContents(page.getByText('Next', { exact: true }).element());
  const { left, top } = range.getBoundingClientRect();
  return [left, top, box('.nd-band').height, box('.nd-band-list').left];
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1920, 700);
});
afterEach(() => {
  document.documentElement.removeAttribute('dir');
});

test.each([
  [1900, 320, 'ltr'],
  [1440, 320, 'ltr'],
  [1440, 240, 'rtl'],
  [1280, 320, 'ltr'],
  [1000, 240, 'ltr'],
])('at %i px, the words stand in the columns of the list beside %i px, %s', async (width, wide, dir) => {
  document.documentElement.dir = dir;
  await render(<Page width={width} wide={wide} />);
  await expect.element(page.getByText('in 15 h')).toBeVisible();
  const side = dir === 'rtl' ? 'right' : 'left';
  const far = dir === 'rtl' ? 'left' : 'right';
  expect(box('.nd-band-label')[side]).toBeCloseTo(box('.nd-items-line')[side], 0);
  expect(box('.nd-band-beside')[side]).toBeCloseTo(box('.nd-items-slot')[side], 0);
  expect(box('.nd-band-end')[far]).toBeCloseTo(box('.nd-items-line[data-at="end"]')[far], 0);
});

test('beside a list without a bar, the words stand in its columns too', async () => {
  await render(<Page width={1440} wide={320} count={4} />);
  await expect
    .poll(() => box('.nd-band-end').right - box('.nd-items-line[data-at="end"]').right)
    .toBeCloseTo(0, 0);
  expect(box('.nd-band-beside').left).toBeCloseTo(box('.nd-items-slot').left, 0);
});

test('long words give way with a sign, the name keeps its line, and a tooltip has all of them', async () => {
  const long = 'in about fifteen hours and some minutes more';
  for (const width of [1440, 390]) {
    const screen = await render(
      <div className="rows-band-page" data-width={width}>
        <RowsBand
          label="Next"
          wide={320}
          onOpen={nothing}
          rows={[
            { id: 'a', title: 'Check of the parts', beside: 'Thursday the 31st of December', end: long },
          ]}
        />
      </div>,
    );
    const [name, end] = ['.nd-band-name', '.nd-band-end'].map((part) => document.querySelector(part));
    expect(name?.scrollWidth).toBe(name?.clientWidth);
    expect(end?.scrollWidth).toBeGreaterThan(end?.clientWidth ?? 0);
    expect(getComputedStyle(end ?? document.body).textOverflow).toBe('ellipsis');
    expect(box('.nd-band-end').right).toBeLessThanOrEqual(box('.nd-band-press').right);
    expect(box('.nd-band-end').left).toBeGreaterThan(box('.nd-band-beside').right);
    await userEvent.hover(page.getByRole('button', { name: /Check of the parts/ }));
    await expect
      .element(page.getByRole('tooltip'))
      .toHaveTextContent(`Check of the parts · Thursday the 31st of December · ${long}`);
    await screen.unmount();
  }
});

test('in a narrow place, each row has two lines and nothing is cut', async () => {
  await render(
    <div className="rows-band-page" data-width="390">
      <RowsBand label="Next" rows={next} wide={320} onOpen={nothing} />
    </div>,
  );
  await expect.element(page.getByText('Thu 01:42')).toBeVisible();
  expect(box('.nd-band-beside').top).toBeGreaterThanOrEqual(box('.nd-band-name').bottom - 1);
  expect(box('.nd-band-beside').left).toBeCloseTo(box('.nd-band-name').left, 0);
  for (const element of document.querySelectorAll('.nd-band, .nd-band-name, .nd-band-quiet, .nd-band-beside'))
    expect(element.scrollWidth).toBeLessThanOrEqual(element.clientWidth);
  await expectNoFaultsInAnyLook();
});

test('each row is one press, a link can go to a new tab, and the band has a name', async () => {
  const onOpen = vi.fn();
  await render(<Page width={1440} wide={320} onOpen={onOpen} />);
  const band = page.getByRole('region', { name: 'Next' });
  await userEvent.click(band.getByRole('button', { name: 'Check of the parts gateway Thu 01:42 in 15 h' }));
  expect(onOpen).toHaveBeenLastCalledWith('check');
  const link = band.getByRole('link', { name: /^Check of the links/ });
  await userEvent.click(link);
  expect(onOpen).toHaveBeenLastCalledWith('links');
  link.element().addEventListener('click', (event) => event.preventDefault());
  await userEvent.click(link, { modifiers: ['ControlOrMeta'] });
  expect(onOpen).toHaveBeenCalledTimes(2);
  await expectNoFaultsInAnyLook();
});

test('a press on the label opens all, and its words stay in their place', async () => {
  const onOpenAll = vi.fn();
  const screen = await render(<Band />);
  const before = labelAt();
  await screen.rerender(<Band onOpenAll={onOpenAll} />);
  expect(labelAt()).toEqual(before);
  await userEvent.click(screen.getByRole('button', { name: 'Next', exact: true }));
  expect(onOpenAll).toHaveBeenCalledOnce();
  await expect.element(screen.getByRole('region', { name: 'Next' })).toBeVisible();
  await expectNoFaultsInAnyLook();
});

test('code that is `plain` has no ground, small letters and the same line', async () => {
  await render(
    <p className="rows-band-line">
      <Code plain>tools/fix-the-list</Code>
    </p>,
  );
  const looks = getComputedStyle(document.querySelector('.nd-code') ?? document.body);
  expect(looks.backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(looks.fontSize).toBe('12px');
  expect(looks.paddingInlineStart).toBe('0px');
  await expectNoFaultsInAnyLook();
});

test('the list has its width before it measures its rows', async () => {
  const seen: string[] = [];
  const widthOf = (element: HTMLElement | null): void => {
    if (element) seen.push(element.style.getPropertyValue('--nd-items-narrow'));
  };
  const List = ({ wide }: { wide: number }): ReactElement => (
    <Rows ref={widthOf} label="Recent" rows={rows} wide={wide} onOpen={nothing} />
  );
  // React gives the refs of a page before it runs the first layout effect.
  const { rerender } = await render(<List wide={400} />);
  expect(seen).toEqual(['400px']);
  await rerender(<List wide={360} />);
  const list = document.querySelector<HTMLElement>('.nd-items');
  expect(list?.style.getPropertyValue('--nd-items-narrow')).toBe('360px');
  await rerender(<List wide={320} />);
  expect(list?.style.getPropertyValue('--nd-items-narrow')).toBe('');
});
