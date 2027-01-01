import { decodeQR } from 'qr/decode.js';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { cdp, page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import * as ui from '../src/index.ts';
import { tones } from '../src/components/tone.ts';
import { finger, small } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

const { Button, List, ListItem, Segmented, Select, Tag, TextInput } = ui;
const chromium = navigator.userAgent.includes('Chrome');
const days = [
  { value: 'a', label: 'Day' },
  { value: 'b', label: 'Week' },
] as const;
const modes = [
  { value: 'a', label: 'Safe' },
  { value: 'b', label: 'Ask before each step' },
] as const;

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const all = (selector: string): DOMRect[] =>
  [...document.querySelectorAll(selector)].map((element) => element.getBoundingClientRect());
const box = (selector: string): DOMRect => find(selector).getBoundingClientRect();
const style = (selector: string): CSSStyleDeclaration => getComputedStyle(find(selector));
/** The color of the line that a shadow draws. */
const colorOf = (selector: string): string => /rgba?\([^)]*\)/.exec(style(selector).boxShadow)?.[0] ?? '';
/** An element with this width. */
const wide = (width: number) => (element: HTMLElement | null) => {
  if (element) element.style.width = `${String(width)}px`;
};

const bar = (value?: number): ReactElement => (
  <>
    <ui.Progress label="Copy" {...(value === undefined ? {} : { value })} />
    <p id="after">Text</p>
  </>
);
const inGrid = (part: ReactElement): ReactElement => (
  <div ref={(element) => element?.style.setProperty('display', 'grid')}>{part}</div>
);
const listOf = (dense: boolean): ReactElement => (
  <List dense={dense}>
    <ListItem title="One" />
    <ListItem title="Two" actions={<Button size="small">Open</Button>} />
    <ListItem title="Three" actions={<Button>Open</Button>} />
    <ListItem title="Four" actions={<ui.Switch aria-label="On" />} />
  </List>
);
const rowHeights = (): number[] => all('.nd-list-item').map(({ height }) => Math.round(height));
const leftOf = (part: string): number[] => all(`.nd-timeline-${part}`).map(({ left }) => Math.round(left));
/** Four codes in two lines, each from its quarter of the picture. */
const readFour = async (): Promise<string[]> => {
  const file = await page.elementLocator(find('.nd-qr-code')).screenshot({ base64: true, save: false });
  const text = typeof file === 'string' ? file : file.base64;
  const bytes = Uint8Array.from(atob(text), (letter) => letter.codePointAt(0) ?? 0);
  const picture = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
  const canvas = document.createElement('canvas');
  const [w, h] = [Math.floor(picture.width / 2), Math.floor(picture.height / 2)];
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('No canvas');
  return [0, 1, 2, 3].map((at) => {
    context.drawImage(picture, -(at % 2) * w, -Math.floor(at / 2) * h);
    return decodeQR(context.getImageData(0, 0, w, h), { timeLimit: 2000 });
  });
};

function Line(): ReactElement {
  return (
    <div ref={(element) => element?.style.setProperty('display', 'flex')}>
      <TextInput aria-label="Name" />
      <Select aria-label="Mode" options={modes} defaultValue="a" />
      <Segmented aria-label="Time" options={days} defaultValue="a" />
      <Button>Cancel</Button>
    </div>
  );
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});
afterEach(() => document.documentElement.removeAttribute('dir'));

describe.each(['paper', 'transit'])('%s', (look) => {
  test('the controls of one row have one height and one ground, and no inner shadow', async () => {
    setLook(look, 'light');
    await render(<Line />);
    const parts = ['input.nd-input', '.nd-select', '.nd-segmented', '.nd-button'];
    expect(parts.map((part) => box(part).height)).toEqual([32, 32, 32, 32]);
    expect(new Set(parts.map((part) => style(part).backgroundColor)).size).toBe(1);
    expect(style('.nd-button').boxShadow).toBe('none');
    // One line, and no other shadow
    expect(style('input.nd-input').boxShadow.match(/inset/g)).toHaveLength(1);
    await expectNoFaults();
  });

  test.runIf(chromium)('with a finger, the controls have 44 px', async () => {
    setLook(look, 'light');
    await finger(true);
    onTestFinished(() => finger(false));
    await render(
      <>
        <Line />
        <ui.TagsInput aria-label="Tags" defaultValue={['one']} />
        <ui.Switch aria-label="Dark" />
      </>,
    );
    expect(small()).toEqual([]);
    expect(all('input.nd-input, .nd-select, .nd-segmented, .nd-frame').map(({ height }) => height)).toContain(
      44,
    );
    expect(box('.nd-frame').height).toBe(44);
  });
});

test('a select is as wide as its longest option, and does not change with the value', async () => {
  const screen = await render(<Select aria-label="Mode" options={modes} defaultValue="a" />);
  const before = box('.nd-select').width;
  expect(before).toBeGreaterThanOrEqual(160);
  expect(before).toBeLessThan(260);
  await userEvent.selectOptions(page.getByRole('combobox'), 'b');
  expect(box('.nd-select').width).toBe(before);
  // Its height stays, and so does its text in the middle.
  expect(box('.nd-select').height).toBe(32);
  await screen.rerender(
    <Select aria-label="Mode" options={[{ value: 'a', label: 'Word '.repeat(40) }]} defaultValue="a" />,
  );
  expect(box('.nd-select').width).toBeLessThanOrEqual(320);
  // It fills its place on request, in a column of fields and on a phone.
  await screen.rerender(<Select aria-label="Mode" wide options={modes} defaultValue="a" />);
  expect(box('.nd-select').width).toBeGreaterThan(700);
  await screen.rerender(
    <ui.Field label="Mode">
      <Select options={modes} defaultValue="a" />
    </ui.Field>,
  );
  expect(box('.nd-select').width).toBeGreaterThan(700);
  await screen.rerender(<Select aria-label="Mode" options={modes} defaultValue="a" />);
  expect(box('.nd-select').width).toBe(before);
  await page.viewport(390, 700);
  await expect.poll(() => box('.nd-select').width).toBeGreaterThan(360);
});

test('a segmented control in a grid is only as wide as its words', async () => {
  const screen = await render(inGrid(<Segmented aria-label="Time" options={days} defaultValue="a" />));
  expect(box('.nd-segmented').width).toBeLessThan(200);
  await screen.rerender(inGrid(<Segmented wide aria-label="Time" options={days} defaultValue="a" />));
  expect(box('.nd-segmented').width).toBeGreaterThan(700);
});

test('a switch without words is as high as its track, and a press beside it works', async () => {
  await render(
    <div ref={(element) => element?.style.setProperty('padding', '40px')}>
      <ui.Switch aria-label="Dark" />
    </div>,
  );
  const label = box('.nd-choice-switch');
  expect(label.height).toBe(20);
  document
    .elementFromPoint(label.left + 10, label.top - 4)
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
  await expect.element(page.getByRole('switch')).toBeChecked();
});

test.each([
  [
    'Link',
    <ui.Link key="" quiet href="#a">
      Name
    </ui.Link>,
  ],
  [
    'Button',
    <Button key="" variant="link" quiet>
      Name
    </Button>,
  ],
  [
    'ButtonLink',
    <ui.ButtonLink key="" variant="link" quiet href="#a">
      Name
    </ui.ButtonLink>,
  ],
])('a quiet %s has the color of the text, and a line at the pointer and the focus', async (_, part) => {
  await render(<p>{part}</p>);
  const link = find('p > *');
  const line = (): string => getComputedStyle(link).textDecorationLine;
  // The pointer can stand here from the test before.
  await userEvent.hover(document.documentElement, { position: { x: 5, y: 600 } });
  expect(getComputedStyle(link).color).toBe(style('p').color);
  expect(line()).toBe('none');
  // Firefox shows the focus of a script only with this option, and the others after a key.
  link.focus({ focusVisible: true });
  await userEvent.keyboard('{Shift}');
  await expect.poll(line).toBe('underline');
  link.blur();
  await userEvent.hover(link);
  await expect.poll(line).toBe('underline');
});

test('a tag is 20 px high, and two words in a narrow place are two lines without a cut', async () => {
  const screen = await render(<Tag>Needs review</Tag>);
  expect(box('.nd-tag').height).toBe(20);
  await screen.rerender(
    <div ref={wide(70)}>
      <Tag>Needs review</Tag>
    </div>,
  );
  const tag = find('.nd-tag');
  expect(tag.getBoundingClientRect().height).toBeGreaterThan(28);
  expect(tag.scrollWidth).toBeLessThanOrEqual(tag.clientWidth + 2);
});

test('a main button that is off keeps its hue, and a field that is off is weaker', async () => {
  await render(
    <>
      <Button variant="primary" disabled>
        Save
      </Button>
      <TextInput aria-label="One" placeholder="Name" />
      <TextInput aria-label="Two" placeholder="Name" disabled />
    </>,
  );
  expect(style('.nd-button').backgroundColor).not.toBe(style('input').backgroundColor);
  expect(style('.nd-button').backgroundColor).toMatch(/0\.2\b/);
  const [on, off] = [...document.querySelectorAll('input')].map((input) => ({
    ground: getComputedStyle(input).backgroundColor,
    words: getComputedStyle(input, '::placeholder').color,
  }));
  expect(off?.ground).not.toBe(on?.ground);
  expect(off?.words).not.toBe(on?.words);
});

test('a button at the end does not make a row higher, and a dense list has low rows', async () => {
  const screen = await render(listOf(false));
  // The first one has no line.
  const [, two = 0, three, four] = rowHeights();
  expect([three, four]).toEqual([two, two]);
  await screen.rerender(listOf(true));
  expect(new Set(rowHeights().slice(1)).size).toBe(1);
  expect(rowHeights()[1]).toBeLessThan(two - 5);
});

test('the times and the states of a timeline are columns, and in a narrow place they are above the text', async () => {
  const items = (
    <ui.Timeline>
      <ui.TimelineItem title="Deployed" time="12:04" state={<Tag>Done</Tag>} />
      <ui.TimelineItem title="Created" time="Yesterday evening" state={<Tag>Not yet known</Tag>} />
      <ui.TimelineItem title="Without a time" />
    </ui.Timeline>
  );
  const screen = await render(<div ref={wide(700)}>{items}</div>);
  expect(new Set(leftOf('state')).size).toBe(1);
  expect(new Set(leftOf('main')).size).toBe(1);
  expect(leftOf('main')[0]).toBeGreaterThan(leftOf('state')[0] ?? 0);
  expect(box('.nd-timeline-main').top).toBeLessThan(box('.nd-timeline-time').bottom);
  await expectNoFaults();
  await screen.rerender(<div ref={wide(320)}>{items}</div>);
  await expect
    .poll(() => box('.nd-timeline-main').top)
    .toBeGreaterThanOrEqual(Math.floor(box('.nd-timeline-time').bottom) - 1);
  expect(leftOf('main')[0]).toBe(leftOf('time')[0]);
});

test('there is a line only between two parts that open', async () => {
  await render(
    <>
      <ui.Disclosure summary="One">Text</ui.Disclosure>
      <ui.Disclosure summary="Two">Text</ui.Disclosure>
    </>,
  );
  const lines = [...document.querySelectorAll('details')].map((part) => {
    const { borderTopWidth, borderBottomWidth } = getComputedStyle(part);
    return [borderTopWidth, borderBottomWidth];
  });
  expect(lines).toEqual([
    ['0px', '0px'],
    ['1px', '0px'],
  ]);
});

describe('a mark on a bar', () => {
  const parts = [
    { label: 'Used', value: 40 },
    { label: 'Free', value: 60, free: true },
  ] as const;
  const bars = (at: number): ReactElement => (
    <div ref={wide(300)}>
      <ui.Meter label="Space" value={30} mark={at} markText="The limit" />
      <ui.Progress label="Copy" value={30} mark={at} markText="The limit" />
      <ui.ShareMeter label="Space" parts={parts} limit={at} limitText="The limit" />
      <ui.ForecastMeter label="Cost" used={10} forecast={30} expected={at} expectedText="The limit" />
    </div>
  );

  test.each(['ltr', 'rtl'])('its word is below it and inside of the bar: %s', async (direction) => {
    document.documentElement.dir = direction;
    // A mark moves to its new place, and the test must see the end.
    document.documentElement.dataset['ndMotion'] = 'none';
    onTestFinished(() => {
      delete document.documentElement.dataset['ndMotion'];
    });
    const screen = await render(bars(0));
    for (const at of [0, 3, 50, 97, 100, 140]) {
      await screen.rerender(bars(at));
      const [frame, pins, words] = [box('.nd-progress'), all('.nd-meter-pin'), all('.nd-meter-tip')];
      expect(words).toHaveLength(4);
      for (const [index, word] of words.entries()) {
        const pin = pins[index] ?? new DOMRect();
        expect(word.left, `${String(at)} ${String(index)}`).toBeGreaterThanOrEqual(frame.left - 0.5);
        expect(word.right, `${String(at)} ${String(index)}`).toBeLessThanOrEqual(frame.right + 0.5);
        expect(word.top).toBeGreaterThanOrEqual(pin.bottom);
        expect(word.left).toBeLessThanOrEqual(pin.right);
        expect(word.right).toBeGreaterThanOrEqual(pin.left);
      }
      // The word has its own room.
      const bodies = all('.nd-progress, .nd-share-meter, .nd-forecast-meter');
      for (const [index, word] of words.entries())
        expect(word.bottom).toBeLessThanOrEqual(bodies[index + 1]?.top ?? Infinity);
    }
    await expectNoFaults();
  });

  test('one fault in 2,000 is still visible in a group', async () => {
    const items = ['bad', ...Array.from({ length: 1999 }, () => 'good' as const)] as const;
    await render(
      <div ref={wide(300)}>
        <ui.GroupMeter
          label="Runs"
          items={items}
          states={[
            { value: 'bad', label: 'failed', tone: 'danger' },
            { value: 'good', label: 'done', tone: 'success' },
          ]}
        />
      </div>,
    );
    expect(box('.nd-meter-part').width).toBeGreaterThanOrEqual(2);
  });

  test('a bar without an end is a spinner, and takes the same room as a bar', async () => {
    const screen = await render(bar(20));
    const { top } = box('#after');
    await screen.rerender(bar());
    expect(box('[role="progressbar"] > .nd-spinner').width).toBe(12);
    expect(box('#after').top).toBe(top);
    expect(find('[role="progressbar"]').hasAttribute('aria-valuenow')).toBe(false);
  });
});

test('the first crumb starts at the edge of the text', async () => {
  await render(
    <ui.Breadcrumbs
      items={[
        { href: '#a', label: 'One' },
        { href: '#b', label: 'Two' },
      ]}
    />,
  );
  const range = document.createRange();
  range.selectNodeContents(find('.nd-breadcrumbs a'));
  expect(range.getBoundingClientRect().left).toBeCloseTo(box('.nd-breadcrumbs').left, 0);
});

test('some codes stand on one ground with one empty space, and each is readable', async () => {
  const texts = [1, 2, 3, 4].map((part) => `${String(part)}/4:${'ABC123'.repeat(20 * part)}`);
  const view = (width: number): ReactElement => (
    <div ref={wide(width)}>
      <ui.QrCode size="fill" value={texts} label="A file in four parts" />
    </div>
  );
  const screen = await render(view(601));
  await expect.element(page.getByRole('img', { name: 'A file in four parts' })).toBeVisible();
  expect(document.querySelectorAll('.nd-qr-code path')).toHaveLength(1);
  const svg = document.querySelector('svg');
  await expect.poll(() => svg?.style.length).toBe(1);
  expect(await readFour()).toEqual(texts);
  // The height comes from the codes, and a square is a square.
  expect(Math.abs(box('.nd-qr-code').height - 601)).toBeLessThanOrEqual(1);
  await expectNoFaults();
  // With less room, they stand below each other.
  await screen.rerender(view(170));
  await expect.poll(() => box('.nd-qr-code').height / box('.nd-qr-code').width).toBeGreaterThan(3);
});

test.runIf(chromium)(
  'with the colors of the system, a field with a fault has an edge of its own',
  async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    onTestFinished(async () => {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    });
    const fields: Record<string, ReactElement> = {
      '.nd-input': <ui.TextInput />,
      textarea: <ui.TextArea />,
      '.nd-search > input': <ui.SearchInput label="Search" />,
      '.nd-frame input': (
        <ui.InputGroup end="EUR">
          <ui.TextInput />
        </ui.InputGroup>
      ),
      select: <ui.Select options={days} />,
      '.nd-path-input': <ui.PathField label="Path" value="/home" onValueChange={() => undefined} />,
      '.nd-pin-box': <ui.PinInput />,
      '[role=radiogroup]': <ui.RadioGroup options={days} />,
    };
    const screen = await render(<></>);
    for (const [selector, field] of Object.entries(fields))
      for (const error of [undefined, 'Not correct']) {
        await screen.rerender(
          <ui.Field label="Name" error={error}>
            {field}
          </ui.Field>,
        );
        expect(style(selector).outlineStyle, selector).toBe(error ? 'dashed' : 'none');
      }
  },
);

test.runIf(chromium)(
  'with the colors of the system, a control that is on has the color of a choice',
  async () => {
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    onTestFinished(async () => {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    });
    const { container } = await render(
      <>
        <mark ref={(mark) => mark?.style.setProperty('background', 'Highlight')} />
        <ui.Switch aria-label="On" defaultChecked />
        <ui.Checkbox aria-label="Also" defaultChecked />
        <ui.RadioGroup label="One" defaultValue="a" options={days} />
        <ui.Switch aria-label="Off" />
        <ui.Switch aria-label="Fixed" defaultChecked disabled />
        <Segmented label="Time" options={days} defaultValue="a" />
      </>,
    );
    const highlight = style('mark').backgroundColor;
    const grounds = [...container.querySelectorAll('input')].map(
      (input) => getComputedStyle(input).backgroundColor === highlight,
    );
    // The switch, the box, the first of two radio buttons. A segment has the ground itself, and not its input.
    expect(grounds).toEqual([true, true, true, false, false, false, false, false]);
    const segments = [...container.querySelectorAll('.nd-segment')].map(
      (segment) => getComputedStyle(segment).backgroundColor === highlight,
    );
    expect(segments).toEqual([true, false]);
    expect(style('.nd-segmented').outlineStyle).toBe('solid');
    await expectNoFaults();
  },
);

test.runIf(chromium)(
  'a field in Paper has a quiet line, and a strong one for a person who wants more contrast',
  async () => {
    setLook('paper', 'light');
    await render(
      <>
        <TextInput aria-label="Name" />
        <ui.Checkbox aria-label="On" />
      </>,
    );
    expect(colorOf('.nd-input')).not.toBe(colorOf('.nd-box'));
    await cdp().send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-contrast', value: 'more' }],
    });
    onTestFinished(async () => {
      await cdp().send('Emulation.setEmulatedMedia', { features: [] });
    });
    expect(colorOf('.nd-input')).toBe(colorOf('.nd-box'));
  },
);

test('an icon button keeps its width in a box that is as wide as its content', async () => {
  await render(
    <ui.Stack direction="row" align="start">
      <span ref={(around) => around?.style.setProperty('display', 'flex')}>
        <ui.IconButton
          label="Close"
          ref={(button) => button?.style.setProperty('margin-inline-start', '-8px')}
        >
          <ui.CloseIcon />
        </ui.IconButton>
      </span>
    </ui.Stack>,
  );
  const { width, height } = box('.nd-icon-button');
  expect(width).toBe(height);
});

test.each([
  [900, 112],
  [390, 72],
])('in a text %i px wide, facts and marks with words have one edge at %i px', async (size, edge) => {
  onTestFinished(() => page.viewport(1024, 768));
  await page.viewport(size, 700);
  await render(
    <ui.Prose>
      <List compact marks="word">
        <ListItem mark={<Tag tone="danger">High</Tag>} title="The total has a wrong sign" />
        <ListItem mark={<Tag tone="warning">Medium</Tag>} title="A title is too long" />
      </List>
      <ui.DescriptionList compact items={[{ key: 'owner', label: 'Owner', value: 'The platform team' }]} />
    </ui.Prose>,
  );
  expect(box('.nd-list-mark').width).toBe(edge);
  const [words, value] = [box('.nd-list-body').left, box('dd').left];
  // On a phone, the value of a compact list is below its name, at the edge of the text.
  expect(size > 480 ? words : box('dt').left).toBeCloseTo(value, 0);
  // No word of a mark is cut.
  for (const tag of document.querySelectorAll('.nd-tag'))
    expect(tag.scrollWidth).toBeLessThanOrEqual(tag.clientWidth);
});

const line = (part: string | ReactElement): ReactElement => (
  <ui.Prose>
    <p>Look at {part} now.</p>
  </ui.Prose>
);

test('the ground of a file name has space around its letters, and does not make its line higher', async () => {
  const screen = await render(line('it'));
  const { height } = box('p');
  for (const path of ['app.ts', 'packages/server/src/start-the-server.ts']) {
    await screen.rerender(line(<ui.FileLink path={path} onClick={() => undefined} />));
    expect(box('p').height).toBeCloseTo(height, 0);
    const { height: chip } = box('.nd-file-link-box, .nd-file-link-short');
    expect(chip).toBeGreaterThanOrEqual(20);
    expect(chip).toBeLessThanOrEqual(24);
  }
});

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])('on a strong ground, %s %s', (look, scheme) => {
  test('the words of a button in a banner are easy to read, in each tone', async () => {
    setLook(look, scheme);
    await render(
      <>
        {tones.map((tone) => (
          <ui.Banner key={tone} tone={tone} aria-label={tone} actions={<Button size="small">Upgrade</Button>}>
            Projects stay
            <Button variant="quiet" size="small">
              More
            </Button>
          </ui.Banner>
        ))}
      </>,
    );
    await expectNoFaults();
  });
});

const radio = (name: string) => page.getByRole('radio', { name });

describe('a choice that permits more', () => {
  const rights = [
    { value: 'ask', label: 'Ask' },
    { value: 'off', label: 'Off', disabled: true },
    { value: 'safe', label: 'Safe' },
    { value: 'all', label: 'Allow all', tone: 'attention' as const },
  ];

  test('is not taken by an arrow key: Enter or Space takes it', async () => {
    const change = vi.fn<(value: string) => void>();
    const send = vi.fn<(event: { preventDefault: () => void }) => void>((event) => event.preventDefault());
    await render(
      <form onSubmit={send}>
        <Segmented aria-label="Rights" options={rights} defaultValue="safe" onValueChange={change} />
        <button type="submit">Send</button>
      </form>,
    );
    await userEvent.tab();
    await expect.element(radio('Safe')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}');
    // A screen reader says the state of the radio button with the focus.
    await expect.element(radio('Allow all')).toHaveFocus();
    await expect.element(radio('Allow all')).not.toBeChecked();
    await expect.element(radio('Safe')).toBeChecked();
    expect(change).not.toHaveBeenCalled();
    await userEvent.keyboard('{Enter}');
    await expect.element(radio('Allow all')).toBeChecked();
    expect(change.mock.calls).toEqual([['all']]);
    expect(send).not.toHaveBeenCalled();
    // The others are as in the browser: the key takes them, without the one that is off.
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(radio('Safe')).toBeChecked();
    await userEvent.keyboard('{ArrowUp}');
    await expect.element(radio('Ask')).toBeChecked();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(radio('Allow all')).toHaveFocus();
    await expect.element(radio('Ask')).toBeChecked();
    await userEvent.keyboard(' ');
    await expect.element(radio('Allow all')).toBeChecked();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(radio('Ask')).toBeChecked();
    await radio('Allow all').click({ force: true });
    await expect.element(radio('Allow all')).toBeChecked();
  });

  test('goes the other way from right to left', async () => {
    await render(
      <div dir="rtl">
        <Segmented aria-label="Rights" options={rights} defaultValue="safe" />
      </div>,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowLeft}');
    await expect.element(radio('Allow all')).toHaveFocus();
    await expect.element(radio('Safe')).toBeChecked();
    await userEvent.keyboard('{ArrowRight}{ArrowRight}');
    await expect.element(radio('Ask')).toBeChecked();
  });

  test.each(['paper', 'transit'])('has words that a person can read in %s', async (look) => {
    for (const scheme of ['light', 'dark']) {
      setLook(look, scheme);
      const screen = await render(<Segmented aria-label="Rights" options={rights} defaultValue="all" />);
      await expectNoFaults();
      await screen.unmount();
    }
  });
});
