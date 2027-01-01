// The choice with values: its keys, its size, its anchor and its sheet on a phone.
import { useMemo, useRef, useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  ChoiceMenu,
  FileIcon,
  Link,
  type ChoiceMenuGroup,
  type ChoiceMenuProps,
  type ChoiceMenuSetting,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const rooms = ['Office', 'Photo', 'Kitchen', 'Library', 'Workshop'].map((label) => ({
  value: label.toLowerCase(),
  label,
  icon: <FileIcon />,
  hint: '30 / 12',
}));
const groups: readonly ChoiceMenuGroup[] = [
  { label: 'Second floor', hint: 'pages, black / color', options: rooms },
  { label: 'Cellar', options: [{ value: 'plotter', label: 'Large plotter', note: 'It has one paper.' }] },
];
const long: readonly ChoiceMenuGroup[] = [
  ...groups,
  {
    label: 'Other houses',
    options: Array.from({ length: 24 }, (_, at) => ({
      value: `other${String(at)}`,
      label: `House ${String(at + 1)}`,
    })),
  },
];

type Own = Partial<Pick<ChoiceMenuProps, 'onOpenChange' | 'side' | 'align' | 'className'>>;

function Printer({
  all = groups,
  inField = false,
  start = 'office',
  reason = 'Needs new ink',
  ...own
}: Own & {
  all?: readonly ChoiceMenuGroup[];
  inField?: boolean;
  start?: string;
  reason?: string;
}): ReactElement {
  const [printer, setPrinter] = useState(start);
  const [paper, setPaper] = useState('a4');
  const [quality, setQuality] = useState('normal');
  const [color, setColor] = useState('black');
  const [sides, setSides] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const settings = useMemo<ChoiceMenuSetting[]>(
    () => [
      {
        label: 'Color',
        value: color,
        onValueChange: setColor,
        options: [
          { value: 'black', label: 'Black' },
          { value: 'gray', label: 'Gray', disabled: true },
          { value: 'full', label: 'Full color', tone: 'attention' },
        ],
        note: color === 'black' ? 'Uses only black ink.' : 'Uses all four inks.',
      },
      { label: 'Two sides', detail: 'saves paper', checked: sides, onCheckedChange: setSides },
    ],
    [color, sides],
  );
  const menu = (
    <ChoiceMenu
      {...own}
      label="Printer"
      searchLabel="Search printers"
      trigger={<Button>Open</Button>}
      anchor={inField ? field : undefined}
      groups={all}
      value={printer}
      onValueChange={setPrinter}
      values={(name) =>
        name === 'plotter'
          ? []
          : [
              {
                label: 'Quality',
                value: quality,
                onValueChange: setQuality,
                options: [
                  { value: 'draft', label: 'Draft' },
                  { value: 'normal', label: 'Normal', hint: 'Default' },
                  { value: 'best', label: 'Best', disabled: true, reason },
                ],
              },
              {
                label: 'Paper',
                value: paper,
                onValueChange: setPaper,
                options: [
                  { value: 'a4', label: 'A4' },
                  { value: 'a3', label: 'A3' },
                ],
              },
            ]
      }
      foot={
        <>
          3 hidden printers <Link href="#printers">Manage</Link>
        </>
      }
      settings={settings}
    />
  );
  return (
    <>
      {inField ? (
        <div ref={field} data-testid="field">
          {menu}
        </div>
      ) : (
        menu
      )}
      <p data-testid="now">{[printer, quality, paper, color, String(sides)].join(' ')}</p>
      <Button>After</Button>
    </>
  );
}

const dialog = page.getByRole('dialog', { name: 'Printer' });
const search = page.getByRole('combobox', { name: 'Search printers' });
const now = page.getByTestId('now');
const trigger = page.getByRole('button', { name: 'Open' });
const box = (selector: string): DOMRect => {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
};
const names = (): (string | undefined)[] =>
  [...document.querySelectorAll('.nd-cm-list .nd-cm-name')].map((name) => name.textContent);

beforeEach(async () => {
  await page.viewport(1000, 800);
});
afterEach(() => {
  document.documentElement.dir = '';
  setLook('paper', 'light');
});

async function open(): Promise<void> {
  await trigger.click();
  await expect.element(search).toHaveFocus();
}

test('a closed menu has only its button', async () => {
  const { container } = await render(
    <ChoiceMenu label="Printer" searchLabel="Search" trigger={<Button>Open</Button>} groups={groups} />,
  );
  expect(container.querySelectorAll('*')).toHaveLength(1);
  expect(document.querySelector('.nd-choice-menu')).toBeNull();
});

describe('the keys', () => {
  test('Down goes on from the chosen option, Enter takes it, and the menu stays open', async () => {
    await render(<Printer />);
    await open();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(now).toMatchTextContent(/^office /);
    const active = search.element().getAttribute('aria-activedescendant') ?? '';
    expect(document.getElementById(active)?.textContent).toContain('Photo');
    await userEvent.keyboard('{Enter}');
    await expect.element(now).toMatchTextContent(/^photo normal /);
    await expect.element(dialog).toBeVisible();
    await expect
      .element(page.getByRole('option', { name: /Photo/ }))
      .toHaveAttribute('aria-selected', 'true');
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{Enter}');
    // From the first one, Up goes to the last one.
    await expect.element(now).toMatchTextContent(/^plotter /);
  });

  test.each(['ltr', 'rtl'])('the arrows go to the values and back, %s', async (direction) => {
    document.documentElement.dir = direction;
    const [there, back] = direction === 'ltr' ? ['ArrowRight', 'ArrowLeft'] : ['ArrowLeft', 'ArrowRight'];
    await render(<Printer />);
    await open();
    await userEvent.keyboard(`{${there}}`);
    await expect.element(page.getByRole('option', { name: /Normal/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}{ArrowDown}{Enter}');
    await expect.element(now).toMatchTextContent(/^office normal a3 /);
    // An option that is off can be read, but not taken.
    await userEvent.keyboard('{ArrowUp}{ArrowUp}{Enter}');
    await expect.element(page.getByRole('option', { name: /Best/ })).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}{ArrowUp} ');
    await expect.element(now).toMatchTextContent(/^office draft a3 /);
    await userEvent.keyboard(`{${back}}`);
    await expect.element(search).toHaveFocus();
  });

  test('the option of the keys stays the same when a different one comes in above it', async () => {
    const change = vi.fn();
    const list = (models: readonly string[]): ReactElement => (
      <ChoiceMenu
        label="Model"
        searchLabel="Search models"
        trigger={<Button>Model</Button>}
        groups={[{ options: models.map((label) => ({ value: label, label })) }]}
        value="One"
        onValueChange={change}
      />
    );
    const screen = await render(list(['One', 'Two', 'Three']));
    await userEvent.click(page.getByRole('button', { name: 'Model' }));
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await screen.rerender(list(['New', 'One', 'Two', 'Three']));
    await userEvent.keyboard('{Enter}');
    expect(change).toHaveBeenCalledExactlyOnceWith('Three');
  });

  test('what a person types goes to the search from each place', async () => {
    await render(<Printer />);
    await open();
    await userEvent.keyboard('{ArrowRight}ph');
    await expect.element(search).toHaveFocus();
    await expect.element(search).toHaveValue('ph');
    expect(names()).toEqual(['Photo']);
    expect(document.querySelector('.nd-cm-hit')?.textContent).toBe('Ph');
    // In the words, the arrow goes from letter to letter first.
    await userEvent.keyboard('{ArrowLeft}{ArrowRight}');
    await expect.element(search).toHaveFocus();
    await userEvent.keyboard('{Enter}{ArrowRight}');
    await expect.element(now).toMatchTextContent(/^photo /);
    await expect.element(page.getByRole('option', { name: /Normal/ })).toHaveFocus();
    await userEvent.keyboard('{Backspace}');
    await expect.element(search).toHaveValue('p');
    await userEvent.fill(search, 'xyz');
    await expect.element(page.getByText('No match.')).toBeVisible();
  });

  test('Escape closes it, and the focus goes back to the button', async () => {
    const reasons: string[] = [];
    await render(<Printer onOpenChange={(_, { reason }) => reasons.push(reason)} />);
    await open();
    await userEvent.keyboard('{ArrowRight}{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
    await open();
    await userEvent.click(document.body, { position: { x: 900, y: 5 }, force: true });
    await expect.element(dialog).not.toBeInTheDocument();
    await open();
    await trigger.click();
    await expect.element(dialog).not.toBeInTheDocument();
    expect(reasons).toEqual(['press', 'escape', 'press', 'outside', 'press', 'press']);
  });

  test('Tab goes through the values and the settings', async () => {
    await render(<Printer />);
    await open();
    const stops: (string | null | undefined)[] = [];
    for (let step = 0; step < 5; step += 1) {
      await userEvent.tab();
      const element = document.activeElement;
      stops.push(element?.getAttribute('role') ?? element?.tagName);
    }
    expect(stops).toEqual(['A', 'option', 'option', 'INPUT', 'switch']);
  });
});

describe('the pointer', () => {
  test('a press on a value or a setting keeps the menu open', async () => {
    await render(<Printer />);
    await open();
    await userEvent.click(page.getByRole('option', { name: 'A3' }));
    await userEvent.click(page.getByRole('radio', { name: 'Full color' }), { force: true });
    await userEvent.click(page.getByRole('switch', { name: /Two sides/ }));
    await expect.element(now).toMatchTextContent(/^office normal a3 full true$/);
    await expect.element(page.getByText('Uses all four inks.')).toBeVisible();
    await userEvent.click(page.getByRole('option', { name: /Kitchen/ }));
    await expect.element(now).toMatchTextContent(/^kitchen /);
    await expect.element(dialog).toBeVisible();
  });

  test('an option takes the focus back from values that go away', async () => {
    await render(<Printer />);
    await open();
    await userEvent.keyboard('{ArrowRight}');
    await userEvent.click(page.getByRole('option', { name: 'Large plotter' }));
    await expect.element(search).toHaveFocus();
    await expect.element(page.getByText('It has one paper.')).toBeVisible();
  });
});

describe('the size', () => {
  test('stays the same for each option and each search', async () => {
    await render(<Printer all={long} />);
    await open();
    const { width, height } = box('.nd-choice-menu');
    const same = (): void => {
      const next = box('.nd-choice-menu');
      expect([next.width, next.height]).toEqual([width, height]);
    };
    await userEvent.click(page.getByRole('option', { name: 'Large plotter' }));
    same();
    await userEvent.fill(search, 'office');
    same();
    await userEvent.fill(search, 'xyz');
    same();
  });

  test('a value with a long reason keeps its name, and all words show below it', async () => {
    const reason = 'Buy a second box of ink to use this quality on each printer.';
    await render(<Printer reason={reason} start="plotter" />);
    await open();
    const { height } = box('.nd-choice-menu');
    await userEvent.click(page.getByRole('option', { name: /Office/ }));
    // The room for the lines was there before.
    expect(box('.nd-choice-menu').height).toBe(height);
    const row = page.getByRole('option', { name: `Best ${reason}` }).element();
    const [name, words] = ['.nd-cm-name', '.nd-cm-hint'].map((part) => row.querySelector<HTMLElement>(part));
    if (!name || !words) throw new Error('No words');
    for (const part of [name, words]) expect(part.scrollWidth).toBeLessThanOrEqual(part.clientWidth);
    const [first, second] = [name.getBoundingClientRect(), words.getBoundingClientRect()];
    expect(second.top).toBeGreaterThanOrEqual(first.bottom - 1);
    expect(second.left).toBeCloseTo(first.left, 0);
    const side = document.querySelector('.nd-cm-side');
    expect(side?.scrollHeight).toBe(side?.clientHeight);
    await expectNoFaults();
  });

  test('a short reason stays at the end of the line', async () => {
    await render(<Printer />);
    await open();
    const row = page.getByRole('option', { name: 'Best Needs new ink' }).element();
    expect(row.getBoundingClientRect().height).toBe(32);
  });

  test('has the room for an option with more values than the list has rows', async () => {
    const few = [{ options: [{ value: 'plotter', label: 'Plotter' }, ...rooms.slice(0, 1)] }];
    await render(<Printer all={few} start="plotter" />);
    await open();
    const { height } = box('.nd-choice-menu');
    await userEvent.click(page.getByRole('option', { name: /Office/ }));
    expect(box('.nd-choice-menu').height).toBe(height);
    const side = document.querySelector('.nd-cm-side');
    expect(side?.scrollHeight).toBe(side?.clientHeight);
  });

  test('a long list scrolls in itself, with the chosen option in view', async () => {
    await page.viewport(1000, 520);
    await render(<Printer all={long} start="other20" />);
    await open();
    const menu = box('.nd-choice-menu');
    expect(menu.bottom).toBeLessThanOrEqual(520);
    expect(box('.nd-cm-settings').bottom).toBeLessThanOrEqual(menu.bottom);
    const [list, row] = [box('.nd-cm-list'), box('.nd-cm-list [data-on]')];
    expect(row.top).toBeGreaterThanOrEqual(list.top);
    expect(row.bottom).toBeLessThanOrEqual(list.bottom);
  });
});

test.each([
  ['bottom', 'start', 'ltr'],
  ['top', 'end', 'ltr'],
  ['top', 'start', 'rtl'],
] as const)('stands 6 px outside of its anchor: %s %s %s', async (side, align, direction) => {
  document.documentElement.dir = direction;
  await page.viewport(1000, 1400);
  await render(<Printer inField side={side} align={align} />);
  document
    .querySelector('[data-testid=field]')
    ?.setAttribute('style', 'margin:600px 60px 0;width:700px;padding:40px');
  await open();
  const [field, menu] = [box('[data-testid=field]'), box('.nd-choice-menu')];
  if (side === 'bottom') expect(menu.top - field.bottom).toBeCloseTo(6, 0);
  else expect(field.top - menu.bottom).toBeCloseTo(6, 0);
  if ((align === 'start') === (direction === 'ltr')) expect(menu.left).toBeCloseTo(field.left, 0);
  else expect(menu.right).toBeCloseTo(field.right, 0);
});

test('with room, no limit is written, because all rows inherit it', async () => {
  await render(<Printer all={long} />);
  await open();
  const place = document.querySelector<HTMLElement>('.nd-popover-place');
  expect(place?.style.translate).not.toBe('');
  expect(place?.getAttribute('style')).not.toContain('--available');
  await page.viewport(1000, 420);
  await expect.poll(() => place?.style.getPropertyValue('--available-height')).toMatch(/px$/);
  expect(box('.nd-choice-menu').bottom).toBeLessThanOrEqual(412);
});

test('a choice draws only two rows and the values', async () => {
  await render(<Printer all={long} />);
  await open();
  const changed = new Set<Element | null | undefined>();
  const watch = new MutationObserver((list) => {
    for (const { target } of list)
      changed.add(
        (target instanceof Element ? target : target.parentElement)?.closest(
          '.nd-cm-row, .nd-cm-side, .nd-cm-settings',
        ),
      );
  });
  const menu = document.querySelector('.nd-choice-menu');
  if (menu) watch.observe(menu, { subtree: true, childList: true, attributes: true, characterData: true });
  await userEvent.click(page.getByRole('option', { name: /Kitchen/ }));
  await expect.element(now).toMatchTextContent(/^kitchen /);
  watch.disconnect();
  expect([...changed].map((element) => element?.className.split(' ')[0])).toEqual(
    expect.arrayContaining(['nd-cm-row', 'nd-cm-row']),
  );
  expect([...changed].filter((element) => element?.matches('.nd-cm-list .nd-cm-row'))).toHaveLength(2);
  expect([...changed].some((element) => element?.matches('.nd-cm-settings'))).toBe(false);
});

describe('the sheet of a phone', () => {
  beforeEach(async () => {
    await page.viewport(390, 844);
  });

  test('has the values below the option, and the whole width', async () => {
    await render(<Printer />);
    await trigger.click();
    await expect.element(dialog).toBeVisible();
    const sheet = box('.nd-choice-menu');
    expect([sheet.left, sheet.right, sheet.bottom]).toEqual([0, 390, 844]);
    const cells = page.getByRole('radiogroup', { name: 'Quality' });
    await expect.element(cells).toBeVisible();
    expect(document.querySelector('.nd-cm-cells')?.previousElementSibling?.textContent).toContain('Office');
    await expect.element(page.getByText('Best: Needs new ink')).toBeVisible();
    await userEvent.click(page.getByRole('radio', { name: 'Draft' }), { force: true });
    await userEvent.click(page.getByRole('button', { name: /Library/ }));
    await expect.element(now).toMatchTextContent(/^library draft /);
    expect(document.querySelector('.nd-cm-cells')?.previousElementSibling?.textContent).toContain('Library');
    expect(box('.nd-choice-menu').height).toBe(sheet.height);
    await userEvent.click(document.body, { position: { x: 100, y: 5 }, force: true });
    await expect.element(dialog).not.toBeInTheDocument();
  });

  test('shows its button for closing while the keys are on it', async () => {
    await render(<Printer />);
    await trigger.click();
    await expect.element(page.getByRole('searchbox', { name: 'Search printers' })).toHaveFocus();
    const close = page.getByRole('button', { name: 'Close' });
    expect(getComputedStyle(close.element()).clip).toBe('rect(0px, 0px, 0px, 0px)');
    await userEvent.tab({ shift: true });
    await expect.element(close).toHaveFocus();
    const [button, sheet] = [close.element().getBoundingClientRect(), box('.nd-choice-menu')];
    expect(getComputedStyle(close.element()).clip).toBe('auto');
    expect(button.width).toBeGreaterThanOrEqual(24);
    expect(button.right).toBeLessThan(sheet.right);
    expect(button.top).toBeGreaterThanOrEqual(sheet.top);
    await userEvent.keyboard('{Enter}');
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.element(trigger).toHaveFocus();
  });

  test('works with the keys, and has no fault', async () => {
    await render(<Printer all={long} />);
    await trigger.click();
    await expect.element(page.getByRole('searchbox', { name: 'Search printers' })).toHaveFocus();
    await userEvent.keyboard('o');
    expect(document.querySelector('[data-active]')).toBeNull();
    await userEvent.keyboard('{Backspace}');
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}{Enter}');
    await expect.element(now).toMatchTextContent(/^photo /);
    await expectNoFaults();
  });
});

function Rights({ note }: { note?: string }): ReactElement {
  const [who, setWho] = useState('me');
  const settings: ChoiceMenuSetting[] = [
    {
      label: 'Who takes the pages',
      hideLabel: true,
      showIcons: true,
      info: 'The printer waits for a card.',
      note,
      value: who,
      onValueChange: setWho,
      options: [
        { value: 'me', label: 'Only me', icon: <FileIcon />, iconTone: 'success' },
        { value: 'all', label: 'Everybody', icon: <FileIcon />, iconTone: 'attention' },
      ],
    },
    { label: 'Two sides', beside: true, checked: false, onCheckedChange: vi.fn() },
    { text: '2 jobs wait' },
  ];
  return (
    <ChoiceMenu
      label="Printer"
      searchLabel="Search printers"
      trigger={<Button>Open</Button>}
      groups={groups}
      defaultValue="office"
      values={() => []}
      settings={settings}
    />
  );
}
const middle = (selector: string): number => {
  const { top, height } = box(selector);
  return top + height / 2;
};

describe('settings on one line', () => {
  const chosenWho = page.getByRole('radiogroup', { name: 'Who takes the pages' });

  test('stand beside each other while there is room, with one middle', async () => {
    await render(<Rights />);
    await open();
    expect(document.querySelectorAll('.nd-cm-setting')).toHaveLength(2);
    expect(middle('.nd-cm-settings .nd-choice')).toBe(middle('.nd-cm-settings .nd-segmented'));
    expect(box('.nd-cm-settings .nd-choice').left).toBeGreaterThan(
      box('.nd-cm-settings .nd-segmented').right,
    );
    await expectNoFaults();
  });

  test('stand below each other if the words need the room', async () => {
    await render(<Rights note={'The printer waits for your card, and then it prints. '.repeat(3)} />);
    await open();
    expect(box('.nd-cm-settings .nd-choice').top).toBeGreaterThan(box('.nd-cm-settings .nd-cm-note').bottom);
  });

  test('stand below each other on a phone, and the choices have the width', async () => {
    await page.viewport(390, 844);
    await render(<Rights />);
    await trigger.click();
    await expect.element(chosenWho).toBeVisible();
    expect(document.querySelectorAll('.nd-cm-setting')).toHaveLength(3);
    expect(box('.nd-cm-settings .nd-choice').top).toBeGreaterThan(
      box('.nd-cm-settings .nd-segmented').bottom,
    );
    expect(box('.nd-cm-settings .nd-segmented').width).toBeGreaterThan(290);
    await expectNoFaults();
  });

  test('a hidden name is there for a screen reader, and the "i" comes after the choices', async () => {
    await render(<Rights />);
    await open();
    await expect.element(chosenWho).toBeVisible();
    expect(getComputedStyle(page.getByText('Who takes the pages').element()).position).toBe('absolute');
    const info = page.getByRole('button', { name: 'About Who takes the pages' });
    expect(info.element().getBoundingClientRect().left).toBeGreaterThan(
      box('.nd-cm-settings .nd-segmented').right,
    );
  });

  test('each choice has its icon with its color, also on the ground of the chosen one', async () => {
    await render(<Rights />);
    await open();
    for (const look of ['paper', 'transit']) {
      setLook(look, 'light');
      const icons = [...document.querySelectorAll('.nd-cm-settings .nd-segment .nd-icon')];
      expect(icons).toHaveLength(2);
      const [first, second] = icons.map((icon) => getComputedStyle(icon).color);
      expect(first).not.toBe(second);
      expect(document.querySelectorAll('.nd-cm-icon[data-tone]')).toHaveLength(2);
    }
  });
});

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('has no fault for a screen reader: %s %s', async (look, scheme) => {
  setLook(look, scheme);
  await render(<Printer all={long} />);
  await open();
  await expectNoFaults();
  await userEvent.click(page.getByRole('option', { name: 'Large plotter' }));
  await userEvent.fill(search, 'pl');
  await expectNoFaults();
});
