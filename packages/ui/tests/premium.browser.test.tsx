import type { ReactElement } from 'react';
import { beforeEach, describe, expect, onTestFinished, test } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  Card,
  CloseIcon,
  Code,
  CopyIcon,
  IconButton,
  Menu,
  MenuItem,
  MenuSubmenu,
  Meter,
  InfoIcon,
  Note,
  Progress,
  Prose,
  Row,
  RowList,
  Stack,
  Tabs,
  Tag,
  Tile,
  Tooltip,
} from '../src/index.ts';
import { finger, small } from './finger.ts';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 600);
});

const nothing = (): void => undefined;

function boxOf(selector: string): DOMRect {
  const element = document.querySelector(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element.getBoundingClientRect();
}

const item = (name: string): DOMRect =>
  page.getByRole('menuitem', { name }).element().getBoundingClientRect();

/** Where the words of an element start. */
function startOf(element: Element): number {
  const words = document.createRange();
  words.selectNodeContents(element);
  return words.getBoundingClientRect().left;
}

const isCut = (tab: HTMLElement): boolean => {
  const label = tab.querySelector('.nd-tab-label');
  return label !== null && label.scrollWidth > label.clientWidth;
};

const middle = ({ top, height }: DOMRect): number => top + height / 2;

test('two long names of tabs get shorter beside each other, and a short one stays complete', async () => {
  onTestFinished(() => page.viewport(700, 600));
  await page.viewport(390, 600);
  const names = ['Which database do you want to use?', 'Yes', 'Which part of the server comes first?'];
  await render(
    <Tabs
      label="Questions"
      overflow="scroll"
      options={[
        ...names.slice(0, 2).map((label) => ({ value: label, label, content: label })),
        // A label with hidden words is no text, so the application says what a person sees.
        { value: 'last', label: <b>{names[2]}</b>, text: names[2] ?? '', content: 'Last' },
      ]}
    />,
  );
  const row = document.querySelector('.nd-tab-list');
  const tabs = [...document.querySelectorAll<HTMLElement>('.nd-tab')];
  // All are in view, so a person sees that there is a second question.
  expect(row?.scrollWidth).toBeLessThanOrEqual(row?.clientWidth ?? 0);
  expect(tabs.map((tab) => tab.offsetWidth >= 104)).toEqual([true, false, true]);
  expect(tabs.map(isCut)).toEqual([true, false, true]);
});

test('only one panel of tabs is in the layout after a change', async () => {
  const text = Array.from({ length: 60 }, (_, at) => <p key={at}>Line</p>);
  await render(
    <Tabs
      fill
      label="Parts"
      options={[
        { value: 'a', label: 'One', content: text },
        { value: 'b', label: 'Two', content: text },
      ]}
    />,
  );
  await page.getByRole('tab', { name: 'Two' }).click();
  await expect.element(page.getByRole('tab', { name: 'Two' })).toHaveAttribute('aria-selected', 'true');
  const drawn = [...document.querySelectorAll('.nd-tab-panel')].filter(
    (panel) => panel.getClientRects().length > 0,
  );
  expect(drawn).toHaveLength(1);
});

test('a submenu on a phone stands beside its menu and covers none of its items', async () => {
  await page.viewport(390, 600);
  await render(
    <Menu trigger={<Button>Open</Button>}>
      <MenuSubmenu label="More">
        <MenuItem>Print the complete page</MenuItem>
        <MenuItem>Copy</MenuItem>
      </MenuSubmenu>
      <MenuItem>Rename</MenuItem>
    </Menu>,
  );
  await page.getByRole('button', { name: 'Open' }).click();
  await userEvent.keyboard('{ArrowDown}{ArrowRight}');
  await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toBeVisible();
  const [parent, child] = [...document.querySelectorAll('.nd-menu')].map((menu) =>
    menu.getBoundingClientRect(),
  );
  if (!parent || !child) throw new Error('No submenu');
  // It lies on the edge of its parent, and not on the words.
  expect(child.left).toBeGreaterThanOrEqual(parent.right - 6);
  expect(child.right).toBeLessThanOrEqual(390);
  expect(Math.abs(item('Print the complete page').top - item('More').top)).toBeLessThanOrEqual(1);
});

test('the tip of a row stands above the complete row, and not over its end', async () => {
  await render(
    <div className="room">
      <br />
      <br />
      <RowList label="Rows">
        <Tooltip text="What it does">
          <Row onClick={() => undefined} end="Ready">
            A row
          </Row>
        </Tooltip>
      </RowList>
    </div>,
  );
  await userEvent.hover(page.getByRole('button', { name: /^A row/ }), { position: { x: 30, y: 10 } });
  await expect.element(page.getByRole('tooltip')).toBeVisible();
  const [tip, row] = [boxOf('.nd-tooltip'), boxOf('.nd-row')];
  expect(tip.bottom <= row.top || tip.top >= row.bottom).toBe(true);
  expect(Math.abs(tip.left + tip.width / 2 - (row.left + row.width / 2))).toBeLessThan(2);
});

/** The head of a group: two lines, an arrow at the end, and a bar below. */
const group = (bar: ReactElement | null, second: string | undefined): ReactElement => (
  <Row
    mark={<Tile text="W" />}
    detail={second}
    below={bar}
    expanded
    onExpandedChange={nothing}
    foldLabel="The parts"
    foldPlace="end"
    onClick={nothing}
    actions={[{ label: 'Pin', icon: <CopyIcon />, onClick: nothing }]}
  >
    Website
  </Row>
);

describe('a row', () => {
  test('has room below a bar', async () => {
    await render(
      <Row detail="Copies files" below={<Progress label="Copied" value={40} />} onClick={() => undefined}>
        Copy
      </Row>,
    );
    expect(boxOf('.nd-row').bottom - boxOf('.nd-progress').bottom).toBeGreaterThanOrEqual(6);
  });

  test.each([
    ['a small bar', <Meter key="" size="small" label="Done" value={40} />, '3 of 7 tasks'],
    ['a normal bar', <Progress key="" label="Done" value={40} />, '3 of 7 tasks'],
    ['no bar', null, '3 of 7 tasks'],
    ['one line and a bar', <Meter key="" size="small" label="Done" value={40} />, undefined],
  ])('with an arrow at its end, all stand beside the middle of the text: %s', async (_, bar, second) => {
    await render(group(bar, second));
    await userEvent.hover(document.querySelector('.nd-row') ?? document.body);
    const parts = ['.nd-row-line', '.nd-row-mark', '.nd-row-toggle .nd-icon', '.nd-row-actions button'];
    const middles = parts.map((part) => middle(boxOf(part)));
    expect(Math.max(...middles) - Math.min(...middles), middles.join(' ')).toBeLessThanOrEqual(1.5);
    if (bar) {
      // From the start of the text to the end of the words in the other rows, below the arrow
      const [line, own, all] = ['.nd-row-line', '.nd-progress', '.nd-row'].map(boxOf);
      expect(own?.left).toBeCloseTo(line?.left ?? 0, 0);
      expect((all?.right ?? 0) - (own?.right ?? 0)).toBeCloseTo(10, 0);
      expect(boxOf('.nd-row-toggle').bottom).toBeLessThanOrEqual((own?.top ?? 0) + 1);
    }
    await expectNoFaults();
  });

  test.runIf(server.browser === 'chromium')('its arrow has 44 px for a finger, also with a bar', async () => {
    await finger(true);
    onTestFinished(() => finger(false));
    await render(group(<Meter size="small" label="Done" value={40} />, undefined));
    expect(small()).toEqual([]);
  });

  test('with `center` has its mark, its end and its arrow on one line', async () => {
    await render(
      <Row center arrow mark={<Tag>A</Tag>} end="09:41" detail="Second line" onClick={() => undefined}>
        First line
      </Row>,
    );
    const lines = ['.nd-row', '.nd-row-mark', '.nd-row-end', '.nd-row-arrow'].map((part) =>
      middle(boxOf(part)),
    );
    expect(Math.max(...lines) - Math.min(...lines)).toBeLessThan(1);
    expect(boxOf('.nd-row-end').right).toBeLessThanOrEqual(boxOf('.nd-row-arrow').left);
    await expectNoFaults();
  });
});

test('the words of a `flush` button start at the edge of the text around it', async () => {
  const sizes = ['medium', 'small', 'tiny'] as const;
  await render(
    <div className="room">
      <p>Text</p>
      {sizes.map((size) => (
        <div key={size}>
          <Button variant="quiet" flush size={size}>
            Open
          </Button>
        </div>
      ))}
    </div>,
  );
  const edge = startOf(document.querySelector('p') ?? document.body);
  for (const button of document.querySelectorAll('button')) expect(startOf(button)).toBeCloseTo(edge, 0);
});

test('the words of a button with `flush="end"` end at the edge of the text around it', async () => {
  await render(
    <div className="room">
      {(['medium', 'small', 'tiny'] as const).map((size) => (
        <Stack key={size} direction="row" justify="end">
          <Button variant="quiet" flush="end" size={size}>
            Refresh
          </Button>
        </Stack>
      ))}
      {(['medium', 'small', 'tiny'] as const).map((size) => (
        <Stack key={size} direction="row" justify="end">
          <IconButton label={`Close ${size}`} flush="end" size={size}>
            <CloseIcon />
          </IconButton>
        </Stack>
      ))}
    </div>,
  );
  const room = document.querySelector('.room') ?? document.body;
  const edge = room.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(room).paddingRight);
  const ends = [...document.querySelectorAll('button')].map((button) => {
    const words = document.createRange();
    words.selectNodeContents(button);
    return Math.abs(Math.round(words.getBoundingClientRect().right - edge));
  });
  expect(ends).toEqual([0, 0, 0, 0, 0, 0]);
});

test('a note in a text is an area with its title in the first line, and outside of it the title is above', async () => {
  const note = (
    <Note tone="warning" title="Careful" icon={<InfoIcon />}>
      <p>The file is large.</p>
      <p>It needs a minute.</p>
    </Note>
  );
  await render(
    <>
      <Prose>{note}</Prose>
      {note}
    </>,
  );
  const [inText, alone] = [...document.querySelectorAll('.nd-note')].map((element) => {
    const [title, first, second] = ['.nd-note-title > .nd-part', 'p', 'p + p'].map((part) =>
      element.querySelector(part)?.getBoundingClientRect(),
    );
    const icon = element.querySelector('.nd-icon')?.getBoundingClientRect();
    if (!title || !first || !second || !icon) throw new Error('No note');
    return { title, first, second, icon, style: getComputedStyle(element) };
  });
  if (!inText || !alone) throw new Error('No note');
  expect(inText.first.top).toBeCloseTo(inText.title.top, 0);
  expect(inText.first.left).toBeGreaterThan(inText.title.right);
  expect(inText.second.left).toBeCloseTo(inText.title.left, 0);
  expect(inText.second.top).toBeGreaterThanOrEqual(inText.first.bottom);
  const [icon, word] = [inText.icon, inText.title].map(({ top, height }) => top + height / 2);
  expect(Math.abs((icon ?? 0) - (word ?? 0))).toBeLessThan(1.5);
  expect(alone.first.top).toBeGreaterThanOrEqual(alone.title.bottom);
  for (const { style } of [inText, alone]) expect(style.backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
  await expectNoFaults();
});

test.each([
  ['warning', true],
  ['attention', true],
  ['danger', true],
  ['info', false],
  [undefined, false],
] as const)('a card with the tone %s has a clear edge: %s', async (tone, clear) => {
  await render(
    <Card title="Delete it?" tone={tone} mark={<Tag>A</Tag>}>
      <Button tone="warning">Delete</Button>
    </Card>,
  );
  expect(document.querySelector('.nd-card')?.getAttribute('data-edge')).toBe(clear ? tone : null);
  await expectNoFaults();
});

test('a long path breaks after a slash', async () => {
  await page.viewport(200, 400);
  const screen = await render(<Code>packages/components/source/buttons.tsx</Code>);
  const code = document.querySelector('.nd-code');
  expect(code?.textContent).toBe('packages/components/source/buttons.tsx');
  const walker = document.createTreeWalker(code ?? document.body, NodeFilter.SHOW_TEXT);
  const words = document.createRange();
  while (walker.nextNode()) {
    words.selectNodeContents(walker.currentNode);
    expect(words.getClientRects(), walker.currentNode.nodeValue ?? '').toHaveLength(1);
  }
  await screen.unmount();
});
