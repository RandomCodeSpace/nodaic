// The small "i" after a name: how its tip opens and closes, and that it changes nothing around it.
import { useState, type ReactElement, type ReactNode } from 'react';
import { expect, describe, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Checkbox,
  ChoiceMenu,
  Dialog,
  Drawer,
  Field,
  Fieldset,
  Group,
  Heading,
  InfoTip,
  InlineForm,
  PanePage,
  Popover,
  RadioGroup,
  Setting,
  SettingGroup,
  Switch,
  TextInput,
  TooltipProvider,
} from '../src/index.ts';
import { expectNoFaults } from './setup.ts';

const tip = page.getByRole('tooltip');
const mark = (name: string) => page.getByRole('button', { name: `About ${name}`, exact: true });
const text = 'A log that is older is deleted each night.';
const wait = async (time: number): Promise<void> => {
  await new Promise((done) => {
    setTimeout(done, time);
  });
};
const boxOf = (element: Element | null): DOMRect => (element ?? document.body).getBoundingClientRect();
const wide = (width: number) => (element: HTMLElement | null) => {
  if (element) element.style.width = `${String(width)}px`;
};

const Log = ({ children = text }: { children?: ReactNode }): ReactElement => (
  <p>
    Keep the log <InfoTip label="the log">{children}</InfoTip> <Button>Next</Button>
  </p>
);

describe('the tip', () => {
  test('is not in the page before it opens, with the pointer, with the focus and with a press', async () => {
    await render(<Log />);
    await expect.element(mark('the log')).toBeVisible();
    expect(document.body.textContent).not.toContain(text);
    await userEvent.hover(mark('the log'));
    await expect.element(tip).toHaveTextContent(text);
    await expect.element(mark('the log')).toHaveAccessibleDescription(text);
    await userEvent.hover(page.getByRole('button', { name: 'Next' }));
    await expect.element(tip).not.toBeInTheDocument();
    await userEvent.tab();
    await expect.element(mark('the log')).toHaveFocus();
    await expect.element(tip).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(tip).not.toBeInTheDocument();
    await expect.element(mark('the log')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(tip).toBeVisible();
    await expectNoFaults();
    await mark('the log').click();
    await expect.element(tip).not.toBeInTheDocument();
  });

  test('stays while the pointer goes to it, and its words can be selected', async () => {
    await render(<Log />);
    await mark('the log').click();
    await expect.element(tip).toBeVisible();
    const [button, box] = [boxOf(mark('the log').element()), boxOf(tip.element())];
    // From the mark over the space between both
    for (const y of [button.top + 2, (button.top + box.bottom) / 2, box.bottom - 10]) {
      const target = document.elementFromPoint(button.left + 12, y);
      expect(target?.closest('.nd-info, .nd-tooltip')).not.toBeNull();
    }
    expect(getComputedStyle(tip.element()).userSelect).not.toBe('none');
    // A press on the words takes the focus from the mark.
    await tip.click();
    await wait(200);
    await expect.element(tip).toBeVisible();
    await userEvent.hover(page.getByRole('button', { name: 'Next' }));
    await wait(200);
    await expect.element(tip).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect.element(tip).not.toBeInTheDocument();
  });

  test('has paragraphs, and is never wider than 280 px', async () => {
    await render(
      <Log>
        <p>{text.repeat(4)}</p>
        <p>{text}</p>
      </Log>,
    );
    await mark('the log').click();
    await expect.element(tip).toBeVisible();
    expect(boxOf(tip.element()).width).toBe(280);
    const [first, second] = [...tip.element().children].map((one) => one.getBoundingClientRect());
    expect((second?.top ?? 0) - (first?.bottom ?? 0)).toBeGreaterThan(6);
    expect((first?.top ?? 0) - boxOf(tip.element()).top).toBeLessThan(12);
  });

  test('gets its Escape alone, and the window below it stays', async () => {
    await render(
      <Dialog defaultOpen title="Logs">
        <Field label="Time" info={text}>
          <TextInput />
        </Field>
      </Dialog>,
    );
    await mark('Time').click();
    await expect.element(tip).toBeVisible();
    await tip.click();
    await expect.element(tip).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(tip).not.toBeInTheDocument();
    await expect.element(page.getByRole('dialog')).toBeVisible();
  });
});

describe('a part with an explanation', () => {
  /** The name of the control, its text, and the part with and without `info`. */
  const parts: readonly [string, (info?: string) => ReactElement][] = [
    [
      'Field',
      (info) => (
        <Field label="Time" info={info}>
          <TextInput />
        </Field>
      ),
    ],
    [
      'Field row',
      (info) => (
        <Field row label="Time" info={info}>
          <TextInput />
        </Field>
      ),
    ],
    ['Fieldset', (info) => <Fieldset legend="Time" info={info} />],
    ['Setting', (info) => <Setting title="Time" info={info} />],
    ['Setting with help', (info) => <Setting title="Time" info={info} help="Now 14:05" answer={null} />],
    [
      'Setting with a control',
      (info) => (
        // It is never without a group, which has the rules for a narrow place.
        <SettingGroup>
          <Setting title="Time" info={info}>
            <TextInput />
          </Setting>
        </SettingGroup>
      ),
    ],
    ['SettingGroup', (info) => <SettingGroup title="Time" info={info} />],
    ['Switch', (info) => <Switch info={info}>Time</Switch>],
    ['Checkbox', (info) => <Checkbox info={info}>Time</Checkbox>],
    [
      'Checkbox with help',
      (info) => (
        <Checkbox info={info} help="Now 14:05">
          Time
        </Checkbox>
      ),
    ],
  ];
  const named = '[role=switch], [role=group], fieldset, input';

  test.each(parts)('%s: the control has the text, also while the tip is closed', async (_, part) => {
    await render(<div>{part(text)}</div>);
    const control = page.elementLocator(document.querySelector(named) ?? document.body);
    await expect.element(control).toHaveAccessibleName('Time');
    await expect.element(control).toHaveAccessibleDescription(expect.stringContaining(text));
    await expect.element(mark('Time')).toHaveAccessibleDescription(text);
    await expectNoFaults();
  });

  test.each(parts)('%s: the mark makes nothing higher, and its area is 24 px', async (_, part) => {
    const screen = await render(<div>{part()}</div>);
    const around = (): number => boxOf(screen.container.firstElementChild).height;
    const before = around();
    await screen.rerender(<div>{part(text)}</div>);
    expect(around()).toBeCloseTo(before, 1);
    const { width, height } = boxOf(mark('Time').element());
    expect([width, height]).toEqual([24, 24]);
  });

  test('has the mark directly after its name, on the line of the last word', async () => {
    const screen = await render(<div />);
    for (let width = 90; width < 260; width += 7) {
      await screen.rerender(
        <>
          <div ref={wide(width)}>
            <Heading info={text}>The load of each server</Heading>
            <Field label="The load of each server" info={text}>
              <TextInput />
            </Field>
            <Checkbox info={text}>The load of each server</Checkbox>
          </div>
          {/* So wide are its switch and the gap before it. */}
          <div ref={wide(width + 48)}>
            <SettingGroup>
              <Setting title="The load of each server" info={text} />
            </SettingGroup>
          </div>
        </>,
      );
      for (const one of document.querySelectorAll('.nd-info')) {
        const words = document.createRange();
        words.selectNodeContents(one.parentElement?.previousElementSibling ?? one);
        const last = [...words.getClientRects()].at(-1);
        const own = boxOf(one);
        const at = `${String(width)} px`;
        expect(Math.abs(own.left - (last?.right ?? 0)), at).toBeLessThan(2);
        expect(
          Math.abs((own.top + own.bottom - (last?.top ?? 0) - (last?.bottom ?? 0)) / 2),
          at,
        ).toBeLessThan(4);
      }
    }
  });

  test('changes with a press on its name and beside it, but not with one on the mark', async () => {
    const change = vi.fn<(on: boolean) => void>();
    await render(
      <>
        <Switch info={text} onCheckedChange={change}>
          Time
        </Switch>
        <SettingGroup title="Logs" info={text}>
          <Setting title="Copies" info={text} onCheckedChange={change} />
        </SettingGroup>
        <RadioGroup
          aria-label="Size"
          defaultValue="a"
          options={[
            { value: 'a', label: 'Small' },
            { value: 'b', label: 'Large', info: text },
          ]}
        />
      </>,
    );
    await mark('Time').click();
    await expect.element(tip).toBeVisible();
    expect(change).not.toHaveBeenCalled();
    await page.getByText('Time', { exact: true }).click();
    expect(change.mock.calls).toEqual([[true]]);
    for (const name of ['Logs', 'Copies']) {
      await mark(name).click();
      await expect.element(tip).toBeVisible();
      await userEvent.keyboard('{Escape}');
    }
    expect(change.mock.calls).toEqual([[true]]);
    const control = page.getByRole('switch', { name: 'Time' });
    const row = boxOf(control.element().closest('.nd-choice'));
    // In the middle of the row, where nothing stands
    const between = document.elementFromPoint(row.left + row.width / 2, row.top + row.height / 2);
    await userEvent.click(between ?? document.body);
    await expect.element(control).not.toBeChecked();
    await control.click();
    await expect.element(control).toBeChecked();
    await mark('Large').click();
    await expect.element(page.getByRole('radio', { name: 'Small' })).toBeChecked();
    await page.getByText('Large').click();
    await expect.element(page.getByRole('radio', { name: 'Large' })).toBeChecked();
  });

  test('is a heading whose name is only its words', async () => {
    await render(
      <Heading level={3} info={text}>
        Time
      </Heading>,
    );
    await expect.element(page.getByRole('heading', { name: 'Time', exact: true })).toBeVisible();
    await expect.element(mark('Time')).toBeVisible();
  });
});

describe('a window with an explanation of its title', () => {
  const windows: readonly [string, ReactElement][] = [
    [
      'Dialog',
      <Dialog key="a" defaultOpen title="Logs" info={text}>
        <Button>Next</Button>
      </Dialog>,
    ],
    [
      'Dialog with something at the end of its head',
      <Dialog key="b" defaultOpen title="Logs" info={text} aside="3">
        <Button>Next</Button>
      </Dialog>,
    ],
    [
      'Drawer',
      <Drawer key="c" defaultOpen title="Logs" info={text}>
        <Button>Next</Button>
      </Drawer>,
    ],
    [
      'Popover',
      <Popover key="d" defaultOpen title="Logs" info={text} trigger={<Button>Open</Button>}>
        <Button>Next</Button>
      </Popover>,
    ],
    [
      'Popover with one at its first field',
      <Popover key="e" defaultOpen aria-label="Logs" trigger={<Button>Open</Button>}>
        <Heading>Logs</Heading>
        <Field label="Logs" info={text}>
          <TextInput />
        </Field>
      </Popover>,
    ],
  ];

  test.each(windows)(
    '%s: it is not a part of the name, and the tip does not open with it',
    async (_, part) => {
      // The pointer is where the last test pressed.
      await userEvent.hover(document.body, { position: { x: 1, y: 1 } });
      await render(part);
      await expect.element(page.getByRole('dialog', { name: 'Logs', exact: true })).toBeVisible();
      await expect.element(page.getByRole('heading', { name: 'Logs', exact: true })).toBeVisible();
      expect(document.activeElement?.matches('.nd-info')).toBe(false);
      await wait(250);
      await expect.element(tip).not.toBeInTheDocument();
      await mark('Logs').click();
      await expect.element(tip).toBeVisible();
      await userEvent.keyboard('{Escape}');
      await expect.element(page.getByRole('dialog', { name: 'Logs' })).toBeVisible();
      await expectNoFaults();
    },
  );
});

test.each([undefined, 'The server'])(
  'a page in a panel has it beside its title, with %s above',
  async (above) => {
    const screen = await render(
      <div ref={wide(320)}>
        <PanePage
          title="Logs"
          info={text}
          above={above}
          onBack={() => undefined}
          tools={<Button>Find</Button>}
        />
      </div>,
    );
    await expect.element(page.getByRole('region', { name: 'Logs', exact: true })).toBeVisible();
    const title = (): DOMRect => boxOf(page.getByRole('heading').element());
    expect(boxOf(mark('Logs').element()).left - title().right).toBeCloseTo(0, 0);
    const long = 'The logs of all servers of the last week';
    await screen.rerender(
      <div ref={wide(320)}>
        <PanePage
          title={long}
          info={text}
          above={above}
          onBack={() => undefined}
          tools={<Button>Find</Button>}
        />
      </div>,
    );
    const [own, tool] = [
      boxOf(mark(long).element()),
      boxOf(page.getByRole('button', { name: 'Find' }).element()),
    ];
    expect(own.left).toBeCloseTo(title().right, 0);
    expect(own.right).toBeLessThanOrEqual(tool.left + 2);
    await mark(long).click();
    await expect.element(tip).toBeVisible();
  },
);

test('a form in the page starts in its first field, and not at the mark before it', async () => {
  await render(
    <InlineForm actions={<Button type="submit">Save</Button>}>
      <Field label="Name" info={text}>
        <TextInput />
      </Field>
    </InlineForm>,
  );
  await expect.element(page.getByRole('textbox')).toHaveFocus();
  await expect.element(tip).not.toBeInTheDocument();
});

test.each(['medium', 'pane', 'large'] as const)('a %s group has it beside its title', async (size) => {
  await render(<Group title="Logs" info={text} size={size} detail="3" />);
  await expect.element(page.getByRole('group', { name: 'Logs', exact: true })).toBeVisible();
  const title = boxOf(page.getByRole('heading', { name: 'Logs', exact: true }).element());
  const words = document.createRange();
  words.selectNodeContents(page.getByRole('heading').element());
  const own = boxOf(mark('Logs').element());
  expect(own.left - words.getBoundingClientRect().right).toBeLessThan(2);
  expect(own.left).toBeGreaterThanOrEqual(title.left);
  await mark('Logs').click();
  await expect.element(tip).toBeVisible();
});

function Printer(): ReactElement {
  const [two, setTwo] = useState(false);
  return (
    <TooltipProvider delay={0}>
      <ChoiceMenu
        label="Printer"
        searchLabel="Search printers"
        trigger={<Button>Office</Button>}
        defaultOpen
        defaultValue="office"
        groups={[{ label: 'Second floor', info: text, options: [{ value: 'office', label: 'Office' }] }]}
        values={() => [
          {
            label: 'Paper',
            info: text,
            options: [{ value: 'a4', label: 'A4' }],
            value: 'a4',
            onValueChange: () => undefined,
          },
        ]}
        settings={[
          {
            label: 'Color',
            info: text,
            options: [
              { value: 'black', label: 'Black' },
              { value: 'all', label: 'All' },
            ],
            value: 'black',
            onValueChange: () => undefined,
          },
          { label: 'Two sides', info: text, checked: two, onCheckedChange: setTwo },
        ]}
      />
    </TooltipProvider>
  );
}

const values = (words: readonly string[], info?: string) => () =>
  ['Effort', 'Context'].map((label) => ({
    label,
    info,
    options: words.map((word) => ({ value: word, label: word })),
    value: words[0],
    onValueChange: () => undefined,
  }));

describe('in a choice menu', () => {
  test('the menu stays open for the tip and for its words, and Escape closes the tip first', async () => {
    await page.viewport(900, 700);
    await render(<Printer />);
    const menu = page.getByRole('dialog', { name: 'Printer' });
    await expect.element(menu).toBeVisible();
    await expectNoFaults();
    for (const name of ['Paper', 'Color', 'Two sides']) {
      await mark(name).click();
      await expect.element(tip).toBeVisible();
      await tip.click();
      await expect.element(tip).toBeVisible();
      await expect.element(menu).toBeVisible();
      await userEvent.keyboard('{Escape}');
      await expect.element(tip).not.toBeInTheDocument();
      await expect.element(menu).toBeVisible();
    }
    await expect.element(page.getByRole('switch')).not.toBeChecked();
    await expect.element(page.getByRole('switch')).toHaveAccessibleDescription(text);
    await expect.element(page.getByRole('listbox', { name: 'Paper' })).toHaveAccessibleDescription(text);
    // A list box can have no button, so a screen reader gets this text with the group.
    await expect.element(page.getByRole('group', { name: 'Second floor' })).toHaveAccessibleDescription(text);
    await userEvent.hover(document.querySelector('.nd-cm-group .nd-info') ?? document.body);
    await expect.element(tip).toBeVisible();
  });

  test.each([360, 390, 430])('cuts no word of a choice in the sheet of a phone of %i px', async (width) => {
    await page.viewport(width, 800);
    for (const words of [
      ['Standard', 'High', 'Max'],
      ['Automatic', 'Low', 'Medium', 'High'],
      ['On', 'Off'],
    ])
      for (const info of [undefined, text]) {
        const screen = await render(
          <ChoiceMenu
            label="Printer"
            searchLabel="Search printers"
            trigger={<Button>Office</Button>}
            defaultOpen
            defaultValue="office"
            groups={[{ options: [{ value: 'office', label: 'Office' }] }]}
            values={values(words, info)}
          />,
        );
        await expect.element(page.getByRole('radiogroup', { name: 'Effort' })).toBeVisible();
        const at = `${words.join(' ')} ${info ?? ''}`;
        for (const word of document.querySelectorAll('.nd-segment > .nd-choice-text'))
          expect(word.scrollWidth, at).toBeLessThanOrEqual(word.clientWidth);
        // Short words stay beside the name.
        const [name, choices] = [
          boxOf(document.querySelector('.nd-cm-cell-name')),
          boxOf(document.querySelector('.nd-segmented')),
        ];
        expect(choices.top > name.bottom, at).toBe(words.length > 2);
        // All of them show without a scroll.
        const list = document.querySelector('.nd-cm-list');
        expect(list?.scrollHeight, at).toBeLessThanOrEqual(list?.clientHeight ?? 0);
        await screen.unmount();
      }
  });

  test.each([390, 900])(
    'a press in the line of a switch changes it, but not one on the mark, at %i px',
    async (width) => {
      await page.viewport(width, 800);
      await render(<Printer />);
      const control = page.getByRole('switch', { name: 'Two sides' });
      await expect.element(control).toBeVisible();
      const row = boxOf(control.element().closest('.nd-choice'));
      const [own, end] = [boxOf(mark('Two sides').element()), boxOf(control.element())];
      let on = false;
      for (const x of [row.left + 4, own.right + 8, (own.right + end.left) / 2, end.left - 4, end.left + 10])
        for (const y of [row.top + 2, row.bottom - 2]) {
          await userEvent.click(document.elementFromPoint(x, y) ?? document.body, { force: true });
          on = !on;
          await expect
            .element(control, { message: `${String(x)} ${String(y)}` })
            .toHaveProperty('checked', on);
        }
      await mark('Two sides').click();
      await expect.element(control).toHaveProperty('checked', on);
    },
  );

  test('has the marks in the sheet of a phone too', async () => {
    await page.viewport(390, 800);
    await render(<Printer />);
    await expect.element(page.getByRole('dialog', { name: 'Printer' })).toBeVisible();
    for (const name of ['Second floor', 'Paper', 'Color', 'Two sides']) {
      await mark(name).click();
      await expect.element(tip).toBeVisible();
      await userEvent.keyboard('{Escape}');
      await expect.element(tip).not.toBeInTheDocument();
    }
    await expectNoFaults();
  });
});
