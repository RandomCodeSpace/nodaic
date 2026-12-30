import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as ui from '../src/index.ts';
import { finger, small } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

const { ProgressCircle, RowGround, RowPress, Select, Switch, TextInput } = ui;
const chromium = navigator.userAgent.includes('Chrome');
/** Firefox draws the list of the system. */
const drawsList = CSS.supports('appearance', 'base-select');
const modes = [
  { value: 'a', label: 'Safe' },
  { value: 'b', label: 'Ask each time' },
  { value: 'c', label: 'Everything' },
] as const;

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const style = (selector: string, part?: string): CSSStyleDeclaration =>
  getComputedStyle(find(selector), part);
const nothing = 'rgba(0, 0, 0, 0)';

const line = (): string => style('.nd-select').outlineStyle;
const optionGround = (at: number): string => style(`option:nth-of-type(${String(at)})`).backgroundColor;
const allFields = (disabled: boolean): ReactElement => (
  <>
    <TextInput aria-label="a" placeholder="x" disabled={disabled} />
    <ui.TextArea aria-label="b" placeholder="x" disabled={disabled} />
    <ui.SearchInput label="c" placeholder="x" disabled={disabled} />
    <ui.NumberInput aria-label="d" placeholder="x" disabled={disabled} />
    <ui.Combobox aria-label="e" placeholder="x" options={modes} disabled={disabled} />
    <ui.PasswordInput aria-label="f" placeholder="x" disabled={disabled} />
  </>
);
const exampleColors = (): string[] =>
  [...document.querySelectorAll('.nd-input')].map((field) => getComputedStyle(field, '::placeholder').color);
const ring = (): { width: number; part: number } => {
  const value = document.querySelector('.nd-progress-circle-value');
  const free = find('circle');
  const scale = find('svg').getBoundingClientRect().width / 38;
  return {
    width: Number.parseFloat(getComputedStyle(free).strokeWidth) * scale,
    part: Number.parseFloat(value?.getAttribute('stroke-dasharray') ?? '0'),
  };
};
/** Which rows with this role have a ground. */
const grounds = (role: string): boolean[] =>
  [...document.querySelectorAll(`[role="${role}"]`)].map(
    (row) => getComputedStyle(row).backgroundColor !== nothing,
  );
const activeOption = (): number => grounds('option').indexOf(true);
const rowGround = (): string => style('.nd-row-ground').backgroundColor;
/** A square of a code in pixels of CSS. */
const squareSize = (): number => {
  const svg = document.querySelector<SVGSVGElement>('.nd-qr-code > svg');
  return svg ? svg.getBoundingClientRect().width / svg.viewBox.baseVal.width : 0;
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 600);
  await userEvent.hover(document.documentElement, { position: { x: 690, y: 590 } });
});
afterEach(() => document.querySelector<HTMLElement>(':focus')?.blur());

describe('Select', () => {
  test.runIf(drawsList)('shows the line only after a key, also while the list is open', async () => {
    await render(
      <>
        <TextInput aria-label="Name" />
        <Select aria-label="Mode" options={modes} defaultValue="b" />
      </>,
    );
    // A letter in a text and then a press, as a person does it all the time
    await page.getByRole('textbox').click();
    await userEvent.keyboard('a');
    const select = page.getByRole('combobox');
    await select.click();
    await expect.poll(() => find('.nd-select').matches(':open')).toBe(true);
    expect(line()).toBe('none');
    await page.getByRole('option', { name: 'Everything' }).click();
    await expect.poll(() => find('.nd-select').matches(':open')).toBe(false);
    await expect.element(select).toHaveValue('c');
    await expect.element(select).toHaveFocus();
    expect(line()).toBe('none');
    // The first key brings it back.
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await userEvent.keyboard('{Tab}');
    await expect.element(select).toHaveFocus();
    expect(line()).toBe('solid');
  });

  test.runIf(drawsList)(
    'the chosen option has only the check mark, and the one of the keys a ground',
    async () => {
      await render(<Select aria-label="Mode" options={modes} defaultValue="b" />);
      find('.nd-select').focus();
      // On a Mac, Enter does not open a select.
      await userEvent.keyboard(' ');
      await expect.poll(() => find('.nd-select').matches(':open')).toBe(true);
      await userEvent.keyboard('{ArrowDown}');
      await expect.poll(() => optionGround(3)).not.toBe(nothing);
      expect(optionGround(1)).toBe(nothing);
      expect(optionGround(2)).toBe(nothing);
      await userEvent.keyboard('{Escape}');
    },
  );

  test('a menu and a combobox show what is chosen with the check mark, and only the active row has a ground', async () => {
    await render(
      <>
        <ui.Menu trigger={<ui.Button>Open</ui.Button>}>
          <ui.MenuRadioGroup label="Mode" defaultValue="b" options={modes} />
        </ui.Menu>
        <ui.Combobox aria-label="Search" options={modes} defaultValue="b" />
      </>,
    );
    find('.nd-button').focus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => grounds('menuitemradio').filter(Boolean).length).toBe(1);
    await userEvent.keyboard('{Home}');
    await expect.poll(() => grounds('menuitemradio')).toEqual([true, false, false]);
    const mark = page
      .getByRole('menuitemradio', { name: 'Ask each time' })
      .element()
      .querySelector('.nd-check');
    expect(mark?.hasAttribute('data-off')).toBe(false);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => grounds('menuitemradio')).toEqual([]);

    await page.getByRole('combobox', { name: 'Search' }).click();
    await expect.poll(() => grounds('option').length).toBe(3);
    await userEvent.keyboard('{Home}{ArrowDown}');
    for (let step = 0; step < 3 && activeOption() !== 2; step += 1) {
      const before = activeOption();
      await userEvent.keyboard('{ArrowDown}');
      await expect.poll(activeOption).not.toBe(before);
    }
    await expect.poll(() => grounds('option')).toEqual([false, false, true]);
    expect(document.querySelectorAll('[role="option"][aria-selected="true"] .nd-check')).toHaveLength(1);
  });

  test('an option that is not in the list looks as the example text of a field', async () => {
    const options = [{ value: '', label: 'Select one', hidden: true }, ...modes] as const;
    await render(
      <>
        <TextInput aria-label="Name" placeholder="Name" />
        <Select aria-label="Mode" options={options} defaultValue="" />
      </>,
    );
    expect(style('.nd-select').color).toBe(style('input', '::placeholder').color);
    await userEvent.selectOptions(page.getByRole('combobox'), 'a');
    await expect.poll(() => style('.nd-select').color).toBe(style('input').color);
  });
});

test('the example text of each field that is off is weaker, and a value is still readable', async () => {
  const screen = await render(allFields(false));
  const ready = exampleColors();
  expect(ready).toHaveLength(6);
  await screen.rerender(allFields(true));
  const off = exampleColors();
  expect(new Set(off).size).toBe(1);
  expect(off[0]).not.toBe(ready[0]);
  expect(style('.nd-input').color).not.toBe(off[0]);
});

describe('a ring of 16 px', () => {
  test.each(['paper', 'transit'])('has a line of 2.5 px that is inside of it, in %s', async (look) => {
    setLook(look, 'light');
    await render(<ProgressCircle label="Memory" size="xs" value={62} />);
    expect(find('.nd-progress-circle').getBoundingClientRect().width).toBe(16);
    expect(ring().width).toBeCloseTo(2.5, 1);
    // 15.9155 units and half of the line are not more than half of the drawing.
    expect(15.9155 + 3).toBeLessThanOrEqual(19);
    expect(style('.nd-progress-circle-value').strokeLinecap).toBe('butt');
    await expectNoFaults();
  });

  test('shows nothing for 0, something for 1, and a gap for 99', async () => {
    const screen = await render(<ProgressCircle label="Memory" size="xs" value={0} />);
    expect(document.querySelector('.nd-progress-circle-value')).toBeNull();
    const length = (2 * Math.PI * 15.9155 * 16) / 38;
    await screen.rerender(<ProgressCircle label="Memory" size="xs" value={1} />);
    expect((ring().part / 100) * length).toBeGreaterThan(1.5);
    await screen.rerender(<ProgressCircle label="Memory" size="xs" value={99} />);
    expect(((100 - ring().part) / 100) * length).toBeGreaterThan(2);
    await screen.rerender(<ProgressCircle label="Memory" size="xs" value={100} />);
    expect(ring().part).toBe(100);
  });
});

describe('RowGround', () => {
  const press = vi.fn<() => void>();
  const change = vi.fn<(on: boolean) => void>();

  function Rows({ off = false }: { off?: boolean }): ReactElement {
    const [chosen, setChosen] = useState(false);
    return (
      <div ref={(element) => element?.style.setProperty('width', '500px')}>
        <RowGround chosen={chosen} off={off} ref={(element) => element?.style.setProperty('display', 'flex')}>
          <RowPress
            disabled={off}
            onClick={() => {
              press();
              setChosen(true);
            }}
          >
            Laptop
          </RowPress>
          <span ref={(element) => element?.style.setProperty('margin-inline', 'auto')}>Yesterday</span>
          <Switch aria-label="Can sign in" onCheckedChange={change} />
          <ui.IconButton label="More">
            <ui.MoreIcon />
          </ui.IconButton>
        </RowGround>
      </div>
    );
  }

  beforeEach(() => {
    press.mockClear();
    change.mockClear();
  });

  test('a press on a free place goes to its button, and the other controls take their own', async () => {
    await render(<Rows />);
    expect(rowGround()).toBe(nothing);
    await userEvent.hover(page.getByText('Yesterday'), { force: true });
    await expect.poll(rowGround).not.toBe(nothing);
    await page.getByRole('switch').click();
    await page.getByRole('button', { name: 'More' }).click();
    expect(change).toHaveBeenCalledExactlyOnceWith(true);
    expect(press).not.toHaveBeenCalled();
    const text = page.getByText('Yesterday').element().getBoundingClientRect();
    const hit = document.elementFromPoint(text.left + 4, text.top + 4);
    expect(hit).toBe(page.getByRole('button', { name: 'Laptop' }).element());
    await userEvent.click(find('.nd-row-ground'), { position: { x: 250, y: 16 } });
    expect(press).toHaveBeenCalledOnce();
    expect(find('.nd-row-ground').getAttribute('aria-current')).toBe('true');
    await expectNoFaults();
  });

  test('the Tab key goes to the name first, and the ring is around the row', async () => {
    await render(<Rows />);
    await userEvent.tab();
    await expect.element(page.getByRole('button', { name: 'Laptop' })).toHaveFocus();
    expect(style('.nd-row-press', '::after').outlineStyle).toBe('solid');
    const row = find('.nd-row-ground').getBoundingClientRect();
    expect(Number.parseFloat(style('.nd-row-press', '::after').width)).toBeCloseTo(row.width, 0);
  });

  test('a row that is off has no ground below the pointer, and no press', async () => {
    await render(<Rows off />);
    await userEvent.hover(page.getByText('Yesterday'), { force: true });
    expect(rowGround()).toBe(nothing);
    await userEvent.click(find('.nd-row-ground'), { position: { x: 250, y: 16 }, force: true });
    expect(press).not.toHaveBeenCalled();
  });

  test('is a row of a list, and its name can be a link', async () => {
    await render(
      <ul>
        <RowGround as="li">
          <RowPress href="#laptop">Laptop</RowPress>
        </RowGround>
      </ul>,
    );
    await expect.element(page.getByRole('listitem')).toBeVisible();
    await expect.element(page.getByRole('link', { name: 'Laptop' })).toHaveAttribute('href', '#laptop');
    await expectNoFaults();
  });

  test.runIf(chromium)('with a finger, the row and its controls have 44 px', async () => {
    await finger(true);
    onTestFinished(() => finger(false));
    await render(<Rows />);
    expect(find('.nd-row-ground').getBoundingClientRect().height).toBeGreaterThanOrEqual(44);
    expect(small('.nd-row-press')).toEqual([]);
  });
});

test.runIf(chromium)(
  'the squares of a code are whole pixels of the screen at each scale, and follow it',
  async () => {
    onTestFinished(async () => {
      vi.restoreAllMocks();
      await cdp().send('Emulation.clearDeviceMetricsOverride');
      await page.viewport(700, 600);
    });
    // The emulation changes the scale and says nothing. A real zoom sends the event, and here the test does it.
    const queries: MediaQueryList[] = [];
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) => {
      const list = real(query);
      if (query.includes('resolution')) queries.push(list);
      return list;
    });
    await render(
      <div ref={(element) => element?.style.setProperty('width', '425px')}>
        <ui.QrCode size="fill" value={'ABC123'.repeat(333)} label="A file" />
      </div>,
    );
    // 425 px for 133 squares are 3.195 px. The width in CSS does not change, only the screen.
    for (const [scale, size] of [
      [1, 3],
      [1.25, 3 / 1.25],
      [1.5, 4 / 1.5],
      [1.75, 5 / 1.75],
      [2, 3],
      [3, 3],
      [1, 3],
    ] as const) {
      await cdp().send('Emulation.setDeviceMetricsOverride', {
        width: 1280,
        height: 900,
        deviceScaleFactor: scale,
        mobile: false,
      });
      await expect.poll(() => devicePixelRatio).toBe(scale);
      queries.at(-1)?.dispatchEvent(new Event('change'));
      await expect.poll(squareSize).toBeCloseTo(size, 3);
    }
  },
);
