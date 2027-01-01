import { useState, type ReactElement } from 'react';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Button,
  CloseIcon,
  Menu,
  MenuItem,
  Meter,
  Row,
  RowArea,
  RowGroup,
  RowList,
  Tooltip,
  Dot,
  type RowProps,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const row = (name: string) => page.getByRole('button', { name, exact: true });
const box = (element: Element): number[] => {
  const { left, top, width, height } = element.getBoundingClientRect();
  return [left, top, width, height].map((value) => Math.round(value * 10) / 10);
};

function Files({ names, ...rest }: { names: readonly string[] } & Partial<RowProps>): ReactElement {
  return (
    <RowList label="Files">
      {names.map((name) => (
        <Row key={name} onClick={nothing} {...(rest as object)}>
          {name}
        </Row>
      ))}
    </RowList>
  );
}

describe('RowList', () => {
  test('is one tab stop, and the arrow keys, Home and End move the focus', async () => {
    await render(
      <>
        <Files names={['a', 'b', 'c']} />
        <Button>After</Button>
      </>,
    );
    await userEvent.tab();
    await expect.element(row('a')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}{ArrowDown}');
    await expect.element(row('c')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('c')).toHaveFocus();
    await userEvent.keyboard('{Home}');
    await expect.element(row('a')).toHaveFocus();
    await userEvent.keyboard('{End}{ArrowUp}');
    await expect.element(row('b')).toHaveFocus();
    await userEvent.tab();
    await expect.element(row('After')).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect.element(row('b')).toHaveFocus();
  });

  test('the first tab stop is the chosen row', async () => {
    await render(
      <RowList label="Files">
        <Row onClick={nothing}>a</Row>
        <Row onClick={nothing} chosen>
          b
        </Row>
      </RowList>,
    );
    await userEvent.tab();
    await expect.element(row('b')).toHaveFocus();
    await expect.element(row('b')).toHaveAttribute('aria-current', 'true');
  });

  test('the focus stays in the list if its row goes away', async () => {
    const screen = await render(<Files names={['a', 'b', 'c']} />);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowDown}');
    await screen.rerender(<Files names={['a', 'c']} />);
    await expect.element(row('c')).toHaveFocus();
    await screen.rerender(<Files names={['a']} />);
    await expect.element(row('a')).toHaveFocus();
  });

  test('does not take the focus if it was in a different place', async () => {
    const screen = await render(<Files names={['a', 'b']} />);
    await row('b').click();
    const active = document.activeElement;
    if (active instanceof HTMLElement) active.blur();
    await screen.rerender(<Files names={['a']} />);
    await new Promise((done) => setTimeout(done, 50));
    expect(document.activeElement).toBe(document.body);
  });

  test('a fold keeps one tab stop and leaves out its rows', async () => {
    await render(
      <RowList label="Files">
        <RowGroup title="Today">
          <Row onClick={nothing}>a</Row>
        </RowGroup>
        <RowGroup title="Older">
          <Row onClick={nothing}>b</Row>
        </RowGroup>
      </RowList>,
    );
    await userEvent.tab();
    await expect.element(row('Today')).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect.element(row('Today')).toHaveAttribute('aria-expanded', 'false');
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('Older')).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    await expect.element(row('b')).toHaveFocus();
  });
});

function Folder({ onOpen }: { onOpen: () => void }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <RowList label="Files">
      <Row expanded={open} onExpandedChange={setOpen} onClick={onOpen} foldLabel="The files in src">
        src
      </Row>
      {open ? (
        <Row level={1} onClick={nothing}>
          main.go
        </Row>
      ) : null}
      <Row onClick={nothing}>README</Row>
    </RowList>
  );
}

test.each(['ltr', 'rtl'])('the arrow keys open, close and go up in a tree, %s', async (direction) => {
  document.documentElement.dir = direction;
  onTestFinished(() => document.documentElement.removeAttribute('dir'));
  const [forward, backward] =
    direction === 'rtl' ? ['{ArrowLeft}', '{ArrowRight}'] : ['{ArrowRight}', '{ArrowLeft}'];
  const press = vi.fn<() => void>();
  await render(<Folder onOpen={press} />);
  const arrow = row('The files in src');
  await userEvent.tab();
  await expect.element(row('src')).toHaveFocus();
  await userEvent.keyboard(forward);
  await expect.element(arrow).toHaveAttribute('aria-expanded', 'true');
  await expect.element(row('src')).toHaveFocus();
  await userEvent.keyboard('{ArrowDown}');
  await expect.element(row('main.go')).toHaveFocus();
  await userEvent.keyboard(backward);
  await expect.element(row('src')).toHaveFocus();
  await userEvent.keyboard(backward);
  await expect.element(arrow).toHaveAttribute('aria-expanded', 'false');
  expect(press).not.toHaveBeenCalled();
});

test('the arrow is a button of its own if the press opens something else', async () => {
  const press = vi.fn<() => void>();
  await render(<Folder onOpen={press} />);
  await row('The files in src').click();
  await expect.element(row('main.go')).toBeVisible();
  expect(press).not.toHaveBeenCalled();
  await row('src').click();
  expect(press).toHaveBeenCalledOnce();
  await expect.element(row('main.go')).toBeVisible();
  await expect.element(row('src')).not.toHaveAttribute('aria-expanded');
});

describe('the actions of a row', () => {
  const actions = [
    { label: 'Rename', icon: <CloseIcon />, onClick: vi.fn<() => void>() },
    { label: 'Remove', icon: <CloseIcon />, onClick: vi.fn<() => void>() },
  ] as const;

  test('are not in the tab order, and the arrow keys go to them and back', async () => {
    const press = vi.fn<() => void>();
    await render(
      <RowList label="Files">
        <Row onClick={press} actions={actions} end="2 MB">
          a
        </Row>
      </RowList>,
    );
    const main = page.getByRole('button', { name: 'a 2 MB' });
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(row('Rename')).toHaveFocus();
    await userEvent.keyboard('{ArrowRight}{Enter}');
    expect(actions[1].onClick).toHaveBeenCalledOnce();
    expect(press).not.toHaveBeenCalled();
    await userEvent.keyboard('{ArrowLeft}{ArrowLeft}');
    await expect.element(main).toHaveFocus();
    await expectNoFaults();
  });

  test('an action that is off can say why, and one that runs keeps its place', async () => {
    const remove = vi.fn<() => void>();
    await render(
      <RowList label="Files">
        <Row
          onClick={nothing}
          actions={[
            { label: 'Copy', icon: <CloseIcon />, onClick: nothing, busy: true },
            {
              label: 'Remove',
              icon: <CloseIcon />,
              onClick: remove,
              disabled: true,
              reason: 'Only an owner can',
            },
          ]}
        >
          a
        </Row>
      </RowList>,
    );
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(row('Copy')).toHaveAttribute('aria-busy', 'true');
    await userEvent.keyboard('{ArrowRight}{Enter}');
    await expect.element(row('Remove')).toHaveFocus();
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Only an owner can');
    expect(remove).not.toHaveBeenCalled();
  });

  test('take the place of the fact at the end, and nothing moves', async () => {
    const screen = await render(
      <div className="test-room">
        <RowList label="Files">
          <Row onClick={nothing} actions={actions} end="2 MB">
            A long name of a file that does not have enough room in this line, so that it ends with points
          </Row>
        </RowList>
      </div>,
    );
    const part = (name: string): Element => {
      const element = screen.container.querySelector(name);
      if (!element) throw new Error(name);
      return element;
    };
    const before = [box(part('.nd-row')), box(part('.nd-row-title')), box(part('.nd-row-end'))];
    await userEvent.hover(part('.nd-row-main'));
    await expect.poll(() => getComputedStyle(part('.nd-row-actions')).opacity).toBe('1');
    expect(getComputedStyle(part('.nd-row-end')).opacity).toBe('0');
    expect([box(part('.nd-row')), box(part('.nd-row-title')), box(part('.nd-row-end'))]).toEqual(before);
    const [tools, end] = [
      part('.nd-row-actions').getBoundingClientRect(),
      part('.nd-row-end').getBoundingClientRect(),
    ];
    expect(tools.left).toBeGreaterThanOrEqual(end.left - 1);
  });
});

function find(name: string): DOMRect {
  const element = document.querySelector(name);
  if (!element) throw new Error(name);
  return element.getBoundingClientRect();
}

function middle({ top, height }: DOMRect): number {
  return top + height / 2;
}

describe('the two lines of a row', () => {
  test('each line has its own fact at the end, and a small mark is at the first line', async () => {
    await render(
      <Row onClick={nothing} mark={<CloseIcon />} detail="Changed by Ada" end="14:02" detailEnd="Draft">
        plan.md
      </Row>,
    );
    const [first, second] = [middle(find('.nd-row-title')), middle(find('.nd-row-detail'))];
    expect(second).toBeGreaterThan(first + 12);
    expect(Math.abs(middle(find('.nd-row-mark')) - first)).toBeLessThan(2);
    const [time, state] = document.querySelectorAll('.nd-row-end');
    if (!time || !state) throw new Error('No facts');
    expect(Math.abs(middle(time.getBoundingClientRect()) - first)).toBeLessThan(2);
    expect(Math.abs(middle(state.getBoundingClientRect()) - second)).toBeLessThan(2);
    expect(time.getBoundingClientRect().right).toBeCloseTo(state.getBoundingClientRect().right, 0);
    await expect.element(row('plan.md Changed by Ada 14:02 Draft')).toBeVisible();
  });

  test('the title has the same weight with and without a second line', async () => {
    const screen = await render(<Row onClick={nothing}>plan.md</Row>);
    const weight = (): string => {
      const title = screen.container.querySelector('.nd-row-title');
      return title ? getComputedStyle(title).fontWeight : '';
    };
    const before = weight();
    await screen.rerender(
      <Row onClick={nothing} detail="Today">
        plan.md
      </Row>,
    );
    expect(weight()).toBe(before);
  });

  test('a small button in the second line shows more, and Right goes to it', async () => {
    const press = vi.fn<() => void>();
    await render(
      <RowList label="Runs">
        <Row
          onClick={press}
          detail="Ada, Grace, Alan"
          more={{ text: '+3', label: '+3 people', hint: 'Edsger, Barbara, Donald' }}
        >
          Review
        </Row>
      </RowList>,
    );
    const more = row('+3 people');
    const [place, button] = [find('.nd-row-more-place'), more.element().getBoundingClientRect()];
    expect(Math.abs(place.left + place.width / 2 - button.left - button.width / 2)).toBeLessThan(1.5);
    expect(Math.abs(place.top + place.height / 2 - button.top - button.height / 2)).toBeLessThan(2);
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(more).toHaveFocus();
    await more.click();
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Edsger, Barbara, Donald');
    expect(press).not.toHaveBeenCalled();
  });

  test('nothing is drawn for `cond && <X />`', async () => {
    const no = false as boolean;
    const screen = await render(
      <Row
        onClick={nothing}
        mark={no && 'x'}
        detail={null}
        end={no && 'x'}
        detailEnd={undefined}
        below={null}
      >
        plan.md
      </Row>,
    );
    expect(screen.container.querySelectorAll('.nd-row-main > *')).toHaveLength(1);
    expect(screen.container.querySelector('.nd-row')?.hasAttribute('data-two')).toBe(false);
  });
});

const parts = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];

const isCut = (one: HTMLElement | undefined): boolean => (one?.scrollWidth ?? 0) > (one?.clientWidth ?? 0);

test('a title and a long end share the line, and each one gets the room that the other one does not need', async () => {
  const end = 'Auto, now a model with a name';
  const long = 'A title that has more words than its half of the line';
  await page.viewport(300, 600);
  await render(
    <>
      <Row onClick={nothing} end={end}>
        By model
      </Row>
      <Row onClick={nothing} end={end}>
        {long}
      </Row>
      <Row onClick={nothing} end="By the hour now">
        {long}
      </Row>
      <Row onClick={nothing} end={end} detail="The second line">
        By model
      </Row>
    </>,
  );
  const [titles, ends] = [parts('.nd-row-title'), parts('.nd-row-end')];
  expect(ends.map(isCut)).toEqual([false, true, false, false]);
  expect(titles.map(isCut)).toEqual([false, true, true, false]);
  // Both have too many words, so they have the same room.
  expect(Math.abs((titles[1]?.offsetWidth ?? 0) - (ends[1]?.offsetWidth ?? 9))).toBeLessThanOrEqual(1);
  // It loses its last letters and not its first ones.
  const words = document.createRange();
  if (ends[1]) words.selectNodeContents(ends[1]);
  expect(words.getBoundingClientRect().left).toBeGreaterThanOrEqual(
    (ends[1]?.getBoundingClientRect().left ?? 0) - 1,
  );
  // An end stands at the edge of the row, and a line keeps its height.
  const edges = ends.map((one) => Math.round(one.getBoundingClientRect().right));
  expect(new Set(edges).size).toBe(1);
});

test('a RowArea is one tab stop for some lists and single rows', async () => {
  await render(
    <>
      <RowArea>
        <RowList label="Pinned">
          <Row onClick={nothing}>a</Row>
        </RowList>
        <Row onClick={nothing}>b</Row>
        <RowList label="Files">
          <Row onClick={nothing}>c</Row>
        </RowList>
      </RowArea>
      <Button>After</Button>
    </>,
  );
  await userEvent.tab();
  await userEvent.keyboard('{ArrowDown}{ArrowDown}');
  await expect.element(row('c')).toHaveFocus();
  await userEvent.keyboard('{Home}');
  await expect.element(row('a')).toHaveFocus();
  await userEvent.tab();
  await expect.element(row('After')).toHaveFocus();
});

test('the head of a group can be a row with its own press', async () => {
  const press = vi.fn<() => void>();
  function Group(): ReactElement {
    const [open, setOpen] = useState(true);
    return (
      <RowList label="Projects">
        <RowGroup
          card
          label="Website"
          open={open}
          head={
            <Row
              onClick={press}
              expanded={open}
              onExpandedChange={setOpen}
              foldLabel="The parts of the website"
              foldPlace="end"
            >
              Website
            </Row>
          }
        >
          <Row onClick={nothing}>Texts</Row>
        </RowGroup>
        <RowGroup fixed title="Tray">
          <Row onClick={nothing}>Draft</Row>
        </RowGroup>
      </RowList>
    );
  }
  const screen = await render(<Group />);
  expect(screen.container.querySelector('ul > :not(li)')).toBeNull();
  await row('Website').click();
  expect(press).toHaveBeenCalledOnce();
  await row('The parts of the website').click();
  await expect.element(page.getByText('Texts')).not.toBeVisible();
  await expect.element(row('Draft')).toBeVisible();
  expect(page.getByRole('button', { name: 'Tray' }).elements()).toHaveLength(0);
  await expectNoFaults();
});

/** How much more red than green the ground has. */
function redOf(element: HTMLElement): number {
  const canvas = document.createElement('canvas').getContext('2d');
  if (!canvas) throw new Error('No canvas');
  canvas.fillStyle = getComputedStyle(element).backgroundColor;
  canvas.fillRect(0, 0, 1, 1);
  const [red = 0, green = 0] = canvas.getImageData(0, 0, 1, 1).data;
  return red - green;
}

test('a row that needs a look has an area in its color, also below the pointer', async () => {
  setLook('paper', 'light');
  await render(
    <RowList label="Agents">
      <Row onClick={() => undefined} tone="danger" detail="The tool is not there." end="1m">
        Run the tests
      </Row>
      <Row onClick={() => undefined} end="1m">
        Read
      </Row>
    </RowList>,
  );
  const [failed, plain] = [...document.querySelectorAll<HTMLElement>('.nd-row')];
  if (!failed || !plain) throw new Error('No rows');
  expect(redOf(failed)).toBeGreaterThan(20);
  await userEvent.hover(failed);
  expect(redOf(failed)).toBeGreaterThan(20);
  expect(redOf(plain)).toBeLessThan(5);
  const reason = failed.querySelector('.nd-row-detail');
  expect(reason && getComputedStyle(reason).color).toBe('rgb(170, 11, 33)');
  await expectNoFaults();
});

test('a row that opens a menu shows its state', async () => {
  await render(
    <Menu trigger={<Row onClick={nothing}>Account</Row>}>
      <MenuItem>Sign out</MenuItem>
    </Menu>,
  );
  await row('Account').click();
  await expect.element(page.getByRole('menuitem', { name: 'Sign out' })).toBeVisible();
  await expect.poll(() => document.querySelector('.nd-row-main')?.getAttribute('aria-expanded')).toBe('true');
});

test('a button in the field of a name can find one, and the field stays open', async () => {
  const done = vi.fn<(value: string | null) => void>();
  const answers: ((name: string | null) => void)[] = [];
  await render(
    <Row
      onClick={nothing}
      rename={{
        label: 'Name',
        value: 'plan.md',
        open: true,
        onOpen: nothing,
        onDone: done,
        suggest: {
          label: 'Find a name',
          icon: <CloseIcon />,
          run: () => new Promise((resolve) => answers.push(resolve)),
        },
      }}
    >
      plan.md
    </Row>,
  );
  await row('Find a name').click();
  await expect.element(row('Find a name')).toHaveAttribute('aria-busy', 'true');
  expect(done).not.toHaveBeenCalled();
  answers[0]?.('goals.md');
  const field = page.getByRole('textbox', { name: 'Name' });
  await expect.element(field).toHaveValue('goals.md');
  await expect.element(field).toHaveFocus();
  await userEvent.keyboard('{Enter}');
  expect(done).toHaveBeenCalledExactlyOnceWith('goals.md');
});

describe('Row', () => {
  test.each([
    ['tiny', 24, 38],
    ['small', 28, 44],
    ['medium', 32, 52],
    ['large', 36, 60],
  ] as const)('%s is %i px high, and %i px with a second line', async (size, one, two) => {
    const screen = await render(
      <>
        <Row size={size} onClick={nothing}>
          One
        </Row>
        <Row size={size} onClick={nothing} detail="More">
          Two
        </Row>
      </>,
    );
    const heights = [...screen.container.querySelectorAll('.nd-row')].map((line) => box(line)[3]);
    expect(heights).toEqual([one, two]);
  });

  test('a button, a link and a plain line have the same measures', async () => {
    const screen = await render(
      <>
        <Row onClick={nothing}>Name</Row>
        <Row href="/a">Name</Row>
        <Row>Name</Row>
        <Row onClick={nothing} chosen>
          Name
        </Row>
      </>,
    );
    const titles = [...screen.container.querySelectorAll('.nd-row-title')].map((title) =>
      title.getBoundingClientRect(),
    );
    const lines = [...screen.container.querySelectorAll('.nd-row')].map((line) =>
      line.getBoundingClientRect(),
    );
    expect(new Set(lines.map(({ height }) => height)).size).toBe(1);
    expect(new Set(titles.map(({ left }) => left)).size).toBe(1);
    expect(new Set(titles.map(({ top }, at) => Math.round(top - (lines[at]?.top ?? 0)))).size).toBe(1);
  });

  test('F2 changes the name in its place, and the focus comes back', async () => {
    const done = vi.fn<(value: string | null) => void>();
    function File(): ReactElement {
      const [open, setOpen] = useState(false);
      const [name, setName] = useState('plan.md');
      return (
        <RowList label="Files">
          <Row
            onClick={nothing}
            detail="Today"
            rename={{
              label: 'Name of the file',
              value: name,
              open,
              onOpen: () => setOpen(true),
              onDone: (value) => {
                done(value);
                setOpen(false);
                if (value !== null) setName(value);
              },
            }}
          >
            {name}
          </Row>
        </RowList>
      );
    }
    const screen = await render(<File />);
    const line = (): number[] => box(screen.container.querySelector('.nd-row') ?? document.body);
    const before = line();
    await userEvent.tab();
    await userEvent.keyboard('{F2}');
    const field = page.getByRole('textbox', { name: 'Name of the file' });
    await expect.element(field).toHaveFocus();
    expect(line()).toEqual(before);
    await userEvent.keyboard('{Escape}');
    expect(done).toHaveBeenLastCalledWith(null);
    await expect.element(page.getByRole('button')).toHaveFocus();
    await userEvent.keyboard('{F2}');
    await userEvent.fill(field, 'goals.md');
    await userEvent.keyboard('{Enter}');
    expect(done).toHaveBeenLastCalledWith('goals.md');
    expect(done).toHaveBeenCalledTimes(2);
    await expect.element(page.getByRole('button', { name: 'goals.md Today' })).toHaveFocus();
  });

  test('a row that is off can say why with a tooltip', async () => {
    const press = vi.fn<() => void>();
    await render(
      <Tooltip text="Only an owner can open it">
        <Row disabled onClick={press}>
          plan.md
        </Row>
      </Tooltip>,
    );
    await userEvent.tab();
    await expect.element(row('plan.md')).toHaveFocus();
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('Only an owner can open it');
    await userEvent.keyboard('{Enter}');
    expect(press).not.toHaveBeenCalled();
  });
});

const chosenLine = (): string => {
  const chosen = document.querySelector('.nd-row');
  return chosen ? getComputedStyle(chosen, '::before').inlineSize : '';
};
const chosenRow = (below?: ReactElement): ReactElement => (
  <Row chosen detail="3 of 7 tasks" below={below} onClick={nothing}>
    Website
  </Row>
);

test.each(['paper', 'transit'])(
  'a bar below a chosen row does not change the line at its start: %s',
  async (look) => {
    setLook(look, 'light');
    const screen = await render(chosenRow());
    const alone = chosenLine();
    expect(alone).toMatch(/px$/);
    for (const size of ['small', 'medium', 'large'] as const) {
      await screen.rerender(chosenRow(<Meter label="Done" value={40} size={size} />));
      expect(chosenLine(), size).toBe(alone);
    }
  },
);

const wordsOf = (selector: string): DOMRect => {
  const range = document.createRange();
  range.selectNodeContents(document.querySelector(selector) ?? document.body);
  return range.getBoundingClientRect();
};
const placeOf = (selector: string): DOMRect =>
  document.querySelector(selector)?.getBoundingClientRect() ?? new DOMRect();

describe('the marks at the end of a row with two lines', () => {
  const actions = [{ label: 'Remove', icon: <CloseIcon />, onClick: nothing }];

  test.each([
    ['small', false],
    ['small', true],
    ['medium', true],
    ['large', false],
    [undefined, true],
  ] as const)(
    'are in the middle of the lines, also above a bar: %s, in a wrapper %s',
    async (size, wrapped) => {
      const bar = <Meter label="Done" value={40} size={size} />;
      for (const look of ['paper', 'transit'] as const) {
        setLook(look, 'light');
        const screen = await render(
          <Row
            detail="3 of 7 tasks"
            actions={actions}
            below={wrapped ? <span>{bar}</span> : bar}
            expanded={false}
            onExpandedChange={nothing}
            foldLabel="The parts of the release"
            foldPlace="end"
            onClick={nothing}
          >
            Release
          </Row>,
        );
        const text = (wordsOf('.nd-row-title').top + wordsOf('.nd-row-detail').bottom) / 2;
        for (const icon of ['.nd-row-actions .nd-icon', '.nd-row-toggle .nd-icon'])
          expect(Math.abs((placeOf(icon).top + placeOf(icon).bottom) / 2 - text), icon).toBeLessThan(1.6);
        expect(document.querySelectorAll('.nd-row-actions .nd-icon')).toHaveLength(1);
        await screen.unmount();
      }
    },
  );

  test('the icon of an action ends where the dot of the second line ends', async () => {
    setLook('paper', 'light');
    await render(
      <Row
        detail="Waits"
        detailEnd={<Dot tone="warning" label="Waits" />}
        actions={actions}
        onClick={nothing}
      >
        Release
      </Row>,
    );
    const edge = placeOf('.nd-row').right;
    expect(Math.abs(edge - placeOf('.nd-row-actions .nd-icon').right - 10)).toBeLessThan(0.6);
    expect(Math.abs(edge - placeOf('.nd-row-last > *').right - 10)).toBeLessThan(0.6);
  });
});
