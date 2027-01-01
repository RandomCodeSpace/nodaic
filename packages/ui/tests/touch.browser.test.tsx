import type { ReactElement, ReactNode } from 'react';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { page, server } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Banner,
  Button,
  Checkbox,
  ChoiceMenu,
  CommandPalette,
  CodeFiles,
  CopyIcon,
  CountFilter,
  Dialog,
  Field,
  Group,
  Heading,
  IconButton,
  InfoTip,
  MoreIcon,
  Note,
  PanePage,
  ProseImage,
  Row,
  RowList,
  Rows,
  SearchInput,
  Segmented,
  Setting,
  SettingGroup,
  ShellBlock,
  Stack,
  Switch,
  TextInput,
  type ChoiceMenuValues,
} from '../src/index.ts';
import { drawn, finger, small } from './finger.ts';
import { inside, parts } from './parts.tsx';
import './setup.ts';

const commands = [
  { id: 'save', label: 'Save', run: () => undefined },
  { id: 'send', label: 'Send', run: () => undefined },
];

const badge = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="40" height="20"><rect width="40" height="20" fill="#0a6a6f"/></svg>')}`;

const link = (name: string): ReactElement => (
  <Button key={name} variant="link" onClick={() => undefined}>
    {name}
  </Button>
);
const inSentence = (part: ReactNode): ReactElement => <p data-testid="text">The build {part} is there.</p>;
/** The height of the area of a control, and the points of it that a different control takes. */
const areaOf = (name: string): { height: number; taken: number } => {
  const own = page.getByRole('button', { name }).element();
  const { left, top, width, height } = own.getBoundingClientRect();
  const at = (y: number): boolean => own.contains(document.elementFromPoint(left + width / 2, y));
  let [first, last] = [top + height / 2, top + height / 2];
  while (at(first - 1)) first -= 1;
  while (at(last + 1)) last += 1;
  const inner = Array.from({ length: Math.floor(height) - 1 }, (_, index) => top + index + 1);
  return { height: last - first + 1, taken: inner.filter((y) => !at(y)).length };
};

describe.runIf(server.browser === 'chromium')('with a finger', () => {
  beforeAll(async () => {
    await page.viewport(390, 800);
    await finger(true);
  });
  afterAll(async () => {
    await finger(false);
    await page.viewport(1024, 768);
  });

  describe('a link button', () => {
    test.each<[string, ReactElement, number]>([
      ['in a note', <Note key="">The file did not load. {link('Try again')}</Note>, 44],
      ['alone in a paragraph', <p key="">The file did not load. {link('Try again')}</p>, 44],
      [
        'beside a different one',
        <Stack key="" direction="row">
          {[link('Try again'), link('Open the settings')]}
        </Stack>,
        44,
      ],
    ])('that is the only control of its place has 44 px: %s', async (_, part, height) => {
      await render(part);
      expect(areaOf('Try again').height).toBeGreaterThanOrEqual(height);
      expect(small()).toEqual([]);
    });

    test.each<[string, ReactElement]>([
      [
        'a column',
        <Stack key="" gap="xs">
          {[link('Try again'), link('Open the settings'), link('Close it')]}
        </Stack>,
      ],
      [
        'a list',
        <ul key="">
          {['Try again', 'Open the settings'].map((name) => (
            <li key={name}>{link(name)}</li>
          ))}
        </ul>,
      ],
      [
        'a button above',
        <Stack key="" gap="xs">
          {[<Button key="">Open the settings</Button>, link('Try again')]}
        </Stack>,
      ],
      [
        'a row',
        <Stack key="" direction="row">
          {[<Button key="">Open the settings</Button>, link('Try again')]}
        </Stack>,
      ],
    ])('takes nothing from the control beside it: %s', async (_, part) => {
      await render(part);
      expect(areaOf('Open the settings').taken).toBe(0);
      expect(areaOf('Try again').taken).toBe(0);
    });

    test('in a sentence with others is a word, and the lines stay', async () => {
      const text = (part: ReactNode): ReactElement => (
        <p data-testid="text">
          Look at {part} or at {link('the second one')} first.
        </p>
      );
      const screen = await render(text(link('the first one')));
      const height = (): number => screen.getByTestId('text').element().getBoundingClientRect().height;
      expect(areaOf('the first one').height).toBeLessThan(30);
      const before = height();
      await screen.rerender(text('the first one'));
      expect(height()).toBe(before);
    });
  });

  test('a count that is the first part of a page has 44 px, also between its head and a list', async () => {
    await render(
      <PanePage title="Agents" onBack={() => undefined}>
        <CountFilter
          label="Show only"
          options={[
            { value: 'work', label: 'running', count: 4 },
            { value: 'failed', label: 'failed', count: 3 },
          ]}
        />
        <Rows label="Agents" fits rows={[{ id: 'a', title: 'Agent' }]} />
      </PanePage>,
    );
    expect(areaOf('4 running').height).toBeGreaterThanOrEqual(44);
    expect(small()).toEqual([]);
  });

  test('a small picture has 44 px if it is the only control of its place, and else it is a word', async () => {
    const picture = <ProseImage src={badge} alt="The build is good" width={40} height={20} />;
    const screen = await render(inSentence(picture));
    const height = (): number => screen.getByTestId('text').element().getBoundingClientRect().height;
    expect(areaOf('The build is good').height).toBeGreaterThanOrEqual(44);
    expect(small()).toEqual([]);
    const before = height();
    await screen.rerender(
      inSentence(
        <>
          {picture} {link('Open the page')}
        </>,
      ),
    );
    expect(areaOf('The build is good').height).toBeLessThan(30);
    expect(areaOf('Open the page').taken).toBe(0);
    expect(height()).toBe(before);
  });

  test.each(['tiny', 'small', 'medium', 'large'] as const)(
    'a row of the size %s is high enough',
    async (size) => {
      await render(
        <RowList label="Files">
          <Row size={size} onClick={() => undefined}>
            One
          </Row>
          <Row size={size} detail="Two lines" onClick={() => undefined}>
            Two
          </Row>
        </RowList>,
      );
      expect(small()).toEqual([]);
    },
  );

  test.each(['a.css', 'the-session-store-of-the-user.test.tsx'])(
    'the controls in the head of a diff have 44 px in one line and in two: %s',
    async (path) => {
      const aside = (
        <>
          <Checkbox>Read</Checkbox>
          <IconButton size="small" label="Copy">
            <CopyIcon />
          </IconButton>
          <IconButton size="small" label="More">
            <MoreIcon />
          </IconButton>
        </>
      );
      await render(<CodeFiles label="Files" files={[{ path, hunks: [] }]} aside={() => aside} />);
      expect(small()).toEqual([]);
      const height = document.querySelector('.nd-listing-head')?.getBoundingClientRect().height ?? 0;
      expect(height > 50).toBe(path !== 'a.css');
    },
  );

  const explained = (
    <Stack>
      <Heading info="Of all runs.">Logs</Heading>
      <SettingGroup title="Files" info="They are on one disk.">
        <Setting title="Copies" info="Each night." help="Now 3" />
        <Setting title="Logs" info="Each night." />
      </SettingGroup>
      <Field label="Name" info="Other people see it.">
        <TextInput />
      </Field>
      <Checkbox info="Also the hidden ones.">All</Checkbox>
      <Switch info="Also the hidden ones.">All</Switch>
    </Stack>
  );
  const examples: [string, ReactElement][] = [
    ...Object.entries(parts),
    ['names with an explanation', explained],
    ...Object.entries(inside).map(([name, [part, around]]): [string, ReactElement] => [name, around(part)]),
  ];
  test.each(examples)('%s has areas of 44 px', async (_, part) => {
    await render(part);
    await drawn();
    // A button in a line of a change or of a file is as high as the line. A higher one would lie on the next line.
    expect(small('.nd-listing-side, .nd-listing-count')).toEqual([]);
  });

  const explains = 'The office has it from nine to five.';
  const valueOf = (label: string, words: readonly string[]): ChoiceMenuValues => ({
    label,
    info: explains,
    options: words.map((word) => ({ value: word, label: word })),
    value: words[0],
    onValueChange: () => undefined,
  });
  test.each([320, 390, 430, 900])(
    'a choice menu with explained names has areas of 44 px at %i px',
    async (width) => {
      await page.viewport(width, 800);
      for (const words of [
        ['Standard', 'High', 'Max'],
        ['On', 'Off'],
      ]) {
        const screen = await render(
          <ChoiceMenu
            label="Printer"
            searchLabel="Search printers"
            trigger={<Button>Office</Button>}
            defaultOpen
            defaultValue="a"
            groups={['First floor', 'Second floor'].map((label, at) => ({
              label,
              info: explains,
              options: ['a', 'b'].map((value) => ({ value: at === 0 ? value : `${value}2`, label: value })),
            }))}
            values={() => [valueOf('Effort', words), valueOf('Paper', ['A4', 'A3'])]}
            settings={[
              valueOf('Rights', words),
              { label: 'Two sides', info: explains, checked: false, onCheckedChange: () => undefined },
              valueOf('Ink', ['Black', 'All']),
            ]}
          />,
        );
        await drawn(4);
        expect(small(), words.join(' ')).toEqual([]);
        await screen.unmount();
      }
      await page.viewport(390, 800);
    },
  );

  // The last line of a name is full at some of these widths, and the mark stands directly before the control.
  test.each([300, 350, 400, 620])(
    'explained names over and beside a control have areas of 44 px from %i px',
    async (from) => {
      const days = (
        <Segmented
          aria-label="Days"
          defaultValue="Each day"
          options={['Each day', 'Each week', 'Never'].map((value) => ({ value, label: value }))}
        />
      );
      await page.viewport(900, 800);
      const { container } = await render(
        <Stack>
          <Stack gap="s">
            <Stack direction="row" gap="xs" align="center">
              <Heading size="m">Paper</Heading>
              <InfoTip label="Paper">{explains}</InfoTip>
            </Stack>
            {days}
          </Stack>
          <SettingGroup title="Copies" info={explains}>
            <Setting title="Make copies of all the files" info={explains}>
              {days}
            </Setting>
            <Setting title="Keep the copies that are older than a year" info={explains} />
            <Setting title="Check the copies" info={explains} help="The last check was at nine.">
              {days}
            </Setting>
            <Setting title="Say when a copy fails" info={explains} />
          </SettingGroup>
          <Switch info={explains}>Say when one of the copies fails</Switch>
          <Field label="Time" info={explains}>
            {days}
          </Field>
          <Field label="Place" info={explains}>
            <TextInput />
          </Field>
          <div>
            <Field row label="Color" info={explains}>
              {days}
            </Field>
            <Field row label="Size" info={explains}>
              {days}
            </Field>
            <Field row label="Name" info={explains}>
              <TextInput />
            </Field>
          </div>
          <Group title="Printers" info={explains}>
            {days}
          </Group>
        </Stack>,
      );
      await drawn();
      for (let width = from; width < from + 50; width += 3) {
        container.style.inlineSize = `${String(width)}px`;
        expect(small(), `${String(width)} px`).toEqual([]);
      }
      await page.viewport(390, 800);
    },
  );

  test('the first line of a command stands beside the middle of its button', async () => {
    await render(
      <ShellBlock entries={[{ command: 'git status' }, { command: 'word '.repeat(30), output: 'done' }]} />,
    );
    const buttons = [...document.querySelectorAll('.nd-shell-copy')];
    const lines = [...document.querySelectorAll('.nd-shell-command')];
    expect(lines).toHaveLength(2);
    for (const [at, line] of lines.entries()) {
      const height = Number.parseFloat(getComputedStyle(line).lineHeight);
      const button = buttons[at]?.getBoundingClientRect() ?? new DOMRect();
      expect(line.getBoundingClientRect().top + height / 2).toBeCloseTo(button.top + button.height / 2, 0);
    }
  });

  test('a search window is as high as what it found, with and without own rows', async () => {
    const screen = await render(
      <Dialog aria-label="Search" defaultOpen search={<SearchInput label="Search" />}>
        <RowList label="Found">
          <Row onClick={() => undefined}>One</Row>
          <Row onClick={() => undefined}>Two</Row>
        </RowList>
      </Dialog>,
    );
    const own = document.querySelector('.nd-search-window')?.getBoundingClientRect() ?? new DOMRect();
    expect(own.height).toBeLessThan(220);
    await screen.unmount();
    await render(<CommandPalette label="Search" defaultOpen options={commands} />);
    const list = document.querySelector('.nd-search-window')?.getBoundingClientRect() ?? new DOMRect();
    expect([list.top, list.left, list.width]).toEqual([own.top, own.left, own.width]);
  });

  test('a banner with one line is at most 48 px high', async () => {
    await render(
      <Banner tone="info" onOpenChange={() => undefined}>
        A new version is there
      </Banner>,
    );
    expect(document.querySelector('.nd-banner')?.getBoundingClientRect().height).toBeLessThanOrEqual(48);
    expect(small()).toEqual([]);
  });
});
