import './setup.ts';
import '../../ui/src/looks/paper-fonts.css';
import '../../ui/src/looks/transit-fonts.css';
import { Button, DiffCount, Duration, FileIcon, IconButton } from '@nodaic/ui';
import { memo, useState, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { finger, small } from '../../ui/tests/finger.ts';
import {
  EarlierSteps,
  Message,
  Notice,
  Step,
  StepList,
  StepPause,
  TurnLine,
  type StepState,
} from '../src/index.ts';
import { outside, word } from './outside.ts';
import { expectNoFaults, setLook } from './setup.ts';

const states: readonly StepState[] = ['waiting', 'running', 'done', 'failed', 'lost'];
const nothing = (): void => undefined;

function Room({ width, children }: { width: number; children: ReactNode }): ReactElement {
  const size = (element: HTMLElement | null): void => {
    if (element) element.style.inlineSize = `${String(width)}px`;
  };
  return <div ref={size}>{children}</div>;
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 900);
});
afterEach(() => document.documentElement.removeAttribute('dir'));

function heights(): number[] {
  return [...document.querySelectorAll('.nd-work, .nd-work-line')].map(
    (line) => line.getBoundingClientRect().height,
  );
}

test('a press opens the detail, and only then the detail has elements', async () => {
  const make = vi.fn<() => string>(() => 'The content');
  const change = vi.fn<(open: boolean) => void>();
  const screen = await render(
    <StepList>
      <Step title="Read" file="src/invoice.ts" result="412 lines" detail={make} onOpenChange={change} />
    </StepList>,
  );
  const button = page.getByRole('button', { name: 'Read src/invoice.ts Done 412 lines' });
  await expect.element(button).toHaveAttribute('aria-expanded', 'false');
  expect(make).not.toHaveBeenCalled();
  expect(screen.container.querySelector('.nd-work-detail')).toBeNull();
  await button.click();
  await expect.element(button).toHaveAttribute('aria-expanded', 'true');
  await expect.element(page.getByText('The content')).toBeVisible();
  expect(change).toHaveBeenLastCalledWith(true);
  // Safari on a Mac does not give a button the focus with a press.
  document.querySelector<HTMLElement>('.nd-work-line')?.focus();
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => screen.container.querySelector('.nd-work-detail')).toBeNull();
  expect(change).toHaveBeenLastCalledWith(false);
});

test('the application can hold a step closed', async () => {
  const change = vi.fn<(open: boolean) => void>();
  await render(<Step title="Read" detail="Text" open={false} onOpenChange={change} />);
  await page.getByRole('button').click();
  expect(change).toHaveBeenCalledExactlyOnceWith(true);
  await expect.element(page.getByRole('button')).toHaveAttribute('aria-expanded', 'false');
});

test('a screen reader gets a list, the state as a word, and no time that counts', async () => {
  await render(
    <StepList label="Work">
      {states.map((state) => (
        <Step key={state} state={state} title="Test" detail="Text" time={<Duration value={2000} />} />
      ))}
    </StepList>,
  );
  await expect.element(page.getByRole('list', { name: 'Work' })).toBeVisible();
  expect(document.querySelectorAll('li')).toHaveLength(states.length);
  for (const name of [
    'Test Waiting 2s',
    'Test Running',
    'Test Done 2s',
    'Test Failed 2s',
    'Test No result 2s',
  ])
    await expect.element(page.getByRole('button', { name, exact: true })).toBeVisible();
});

test('a control in the title and the buttons at the end are not in the button of the step', async () => {
  const [open, press, more] = [vi.fn<() => void>(), vi.fn<() => void>(), vi.fn<() => void>()];
  await render(
    <Step
      title="Changed"
      control={
        <Button size="tiny" onClick={press}>
          table.tsx
        </Button>
      }
      result="+3"
      time="2s"
      detail="Text"
      actions={
        <Button size="tiny" onClick={more}>
          More
        </Button>
      }
      onOpenChange={open}
    />,
  );
  const main = page.getByRole('button', { name: 'Changed Done +3 2s' });
  await page.getByRole('button', { name: 'table.tsx' }).click();
  await page.getByRole('button', { name: 'More' }).click();
  expect([press.mock.calls.length, more.mock.calls.length, open.mock.calls.length]).toEqual([1, 1, 0]);
  expect(main.element().querySelector('button')).toBeNull();
  // The complete line opens the step, also a place without a text.
  await page.elementLocator(document.querySelector('.nd-work-line') ?? document.body).click({
    position: { x: 500, y: 12 },
  });
  expect(open).toHaveBeenCalledExactlyOnceWith(true);
});

test('content below a step shows also when the step is closed', async () => {
  await render(<Step title="Draw" detail="Text" below="A picture" />);
  await expect.element(page.getByText('A picture')).toBeVisible();
});

test('a group opens to steps with a space at the start', async () => {
  await render(
    <StepList clocks>
      <Step
        clock="09:14"
        title="Read 2 files"
        steps={() => (
          <>
            <Step clock="09:14" title="Read" file="a.ts" />
            <Step title="Read" file="b.ts" />
          </>
        )}
      />
    </StepList>,
  );
  expect(document.querySelectorAll('li')).toHaveLength(1);
  await page.getByRole('button').click();
  if (import.meta.env['VITE_SHOTS']) await page.screenshot({ path: '__screenshots__/group.png' });
  const [outer, first, second] = [...document.querySelectorAll('.nd-work-title')].map(
    (title) => title.getBoundingClientRect().left,
  );
  expect(first).toBe((outer ?? 0) + 24);
  expect(second).toBe(first);
  // The clock times stay in one column.
  const clocks = [...document.querySelectorAll('.nd-work-clock')].map(
    (one) => one.getBoundingClientRect().left,
  );
  expect(new Set(clocks).size).toBe(1);
});

function Work(): ReactElement {
  const [every, setEvery] = useState(false);
  return (
    <StepList>
      {every ? (
        <Step title="First" detail="Text" />
      ) : (
        <EarlierSteps count={12} onShow={() => setEvery(true)} />
      )}
      <Step title="Last" detail="Text" />
    </StepList>
  );
}

test('the row for earlier steps goes away, and the focus goes to the first step', async () => {
  await render(<Work />);
  await expect.element(page.getByRole('button', { name: '12 earlier steps Show all' })).toBeVisible();
  document.querySelector<HTMLElement>('.nd-work-line')?.focus();
  await userEvent.keyboard('{Enter}');
  await expect.element(page.getByRole('button', { name: 'First Done' })).toHaveFocus();
});

test.each([
  [800, 24],
  [390, 44],
])('at %i px, a row is %i px high and keeps this height in each state', async (width, height) => {
  await page.viewport(width, 900);
  const time = <Duration value={2000} />;
  await render(
    <StepList>
      {states.flatMap((state) => [
        <Step key={state} state={state} title="Test" />,
        <Step
          key={`${state} full`}
          state={state}
          title={word}
          file="src/a.ts"
          time={time}
          detail="Text"
          result="3"
        />,
        <Step
          key={`${state} icon`}
          state={state}
          title="Test"
          icon={<FileIcon />}
          result={word}
          tone="danger"
        />,
      ])}
    </StepList>,
  );
  expect(new Set(heights())).toEqual(new Set([height]));
});

const place = (name: string): DOMRect =>
  document.querySelector(`.nd-work-${name}`)?.getBoundingClientRect() ?? new DOMRect();

test('the result is after the title, and below it on a phone', async () => {
  await render(<Step title="Find" result="3 matches" time="2s" detail="Text" />);
  expect(place('result').left).toBeGreaterThan(place('title').right);
  await page.viewport(390, 700);
  expect(place('result').top).toBeGreaterThanOrEqual(place('title').bottom - 1);
  expect(place('result').left).toBe(place('title').left);
});

test('in a page of the other direction, a long title loses its end', async () => {
  document.documentElement.dir = 'rtl';
  await page.viewport(390, 700);
  await render(<Step title={'A long title '.repeat(12)} />);
  const title = document.querySelector('.nd-work-title');
  expect(title && getComputedStyle(title).direction).toBe('ltr');
  expect(title?.scrollWidth).toBeGreaterThan(title?.clientWidth ?? 0);
});

test('a long name of a file keeps its ending', async () => {
  await page.viewport(390, 700);
  await render(<Step title="Read" file={`src/components/${'long'.repeat(20)}-table.test.tsx`} />);
  const end = document.querySelector('.nd-cut-name-end');
  expect(end?.textContent).toMatch(/\.test\.tsx$|t\.tsx$/);
  expect(end?.scrollWidth).toBeLessThanOrEqual((end?.clientWidth ?? 0) + 1);
  expect(document.querySelector('.nd-cut-name-folder')?.getBoundingClientRect().width).toBeLessThan(1);
});

test('a list that is alone in a message has the complete width', async () => {
  await render(
    <Message from="assistant">
      <StepList>
        <Step title="Read" />
      </StepList>
    </Message>,
  );
  expect(document.querySelector('.nd-work-list')?.getBoundingClientRect().width).toBeGreaterThan(700);
});

const all = (text: string): ReactElement => (
  <>
    <StepList clocks label="Work">
      <EarlierSteps count={12} onShow={nothing} />
      {states.map((state) => (
        <Step
          key={state}
          state={state}
          clock="09:14"
          title={text}
          file={text}
          result={text}
          tone="attention"
          time="1m 12s"
          detail={text}
          defaultOpen
          below={text}
          control={state === 'failed' ? <a href="#a">{text.slice(0, 30)}</a> : undefined}
          actions={<Button size="tiny">More</Button>}
        />
      ))}
      <Step title={text} wrap time="2s" result="A" defaultOpen steps={<Step title={text} result={text} />} />
      <StepPause>{text}</StepPause>
    </StepList>
    <Notice detail={text} defaultOpen time="09:14" actions={<Button size="tiny">Again</Button>} tone="danger">
      {text}
    </Notice>
  </>
);

describe.each([
  ['paper', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  test('has no accessibility fault', async () => {
    setLook(look, scheme);
    await render(all('Compare the lists'));
    await expectNoFaults();
  });
});

test.each(['ltr', 'rtl'])('long words stay in the box, %s', async (dir) => {
  document.documentElement.dir = dir;
  for (const width of ['w320', 'w700']) {
    const screen = await render(<div className={width}>{all(word)}</div>);
    const box = screen.container.querySelector(`.${width}`);
    if (!box) throw new Error('No box');
    expect(outside(box)).toEqual([]);
    await screen.unmount();
  }
});

const fileIcon = <FileIcon />;

function Entry({ index, running }: { index: number; running: boolean }): ReactElement {
  return (
    <Step
      state={running ? 'running' : 'done'}
      icon={fileIcon}
      title="Read"
      file="src/components/invoice.ts"
      result="412 lines"
      time={<Duration value={1200 + index} />}
      detail={() => {
        throw new Error('A closed step makes no content');
      }}
    />
  );
}

const Kept = memo(Entry);

const entries = Array.from({ length: 300 }, (_, index) => index);

const listOf = (One: typeof Entry | typeof Kept, running: boolean): ReactElement => (
  <StepList>
    {entries.map((index) => (
      <One key={index} index={index} running={running && index === 299} />
    ))}
  </StepList>
);

test.each([
  ['plain', Entry],
  ['with memo', Kept],
])('300 closed steps are small and fast, and one change is fast: %s', async (name, One) => {
  const start = performance.now();
  const screen = await render(listOf(One, true));
  document.body.getBoundingClientRect();
  const first = performance.now() - start;
  const elements = screen.container.querySelectorAll('*').length;
  const before = performance.now();
  await screen.rerender(listOf(One, false));
  document.body.getBoundingClientRect();
  const change = performance.now() - before;
  console.info(
    `300 steps, ${name}: ${String(elements)} elements, ${first.toFixed(0)} ms, change ${change.toFixed(0)} ms`,
  );
  expect(elements).toBeLessThan(300 * 16);
  expect(first).toBeLessThan(1500);
  expect(change).toBeLessThan(500);
});

test('a long clock never lies on the mark, and a long result has points', async () => {
  await render(
    <Room width={700}>
      <StepList clocks="long">
        <Step clock="9:14 AM" title="One" />
        <Step clock="10:26 AM" title="Two" result={'A long result. '.repeat(20)} />
      </StepList>
      <StepList clocks>
        <Step clock="10:26 AM" title="Three" />
      </StepList>
    </Room>,
  );
  const clocks = [...document.querySelectorAll('.nd-work-clock')];
  const marks = [...document.querySelectorAll('.nd-work-mark')].map(
    (mark) => mark.getBoundingClientRect().left,
  );
  for (const [at, clock] of clocks.entries()) {
    const text = document.createRange();
    text.selectNodeContents(clock);
    expect(text.getBoundingClientRect().right).toBeLessThan(marks[at] ?? 0);
  }
  // The rows of one list stay in line.
  expect(marks[0]).toBe(marks[1]);
  const result = document.querySelector('.nd-work-result');
  expect(result?.scrollWidth).toBeGreaterThan(result?.clientWidth ?? 0);
  if (result) expect(getComputedStyle(result).display).toBe('block');
});

test('on a phone, the title takes the free room before the control', async () => {
  const title = 'Changed the sum of the report';
  await render(
    <Room width={340}>
      <StepList>
        <Step title={title} control={<a href="#a">a.ts</a>} detail="Text" time="0.3s" />
      </StepList>
    </Room>,
  );
  const element = document.querySelector('.nd-work-title');
  expect(element?.scrollWidth).toBeLessThanOrEqual(element?.clientWidth ?? 0);
});

function Hidden({ press }: { press: boolean }): ReactElement {
  const [open, setOpen] = useState(false);
  return (
    <StepList>
      <Step title="First" detail="Text" />
      {open ? (
        <Step title="Second" detail={press ? 'Text' : undefined} />
      ) : (
        <EarlierSteps count={1} onShow={() => setOpen(true)} />
      )}
      <Step title="Last" detail="Text" />
    </StepList>
  );
}

test('the focus goes to the step in the place of the row for earlier steps', async () => {
  for (const press of [true, false]) {
    const screen = await render(<Hidden press={press} />);
    document.querySelectorAll<HTMLElement>('.nd-work-line')[1]?.focus();
    await userEvent.keyboard('{Enter}');
    await expect.poll(() => document.activeElement?.textContent).toMatch(/^\s*Second/);
    await screen.unmount();
  }
});

test('nothing opens with a content that is not there', async () => {
  await render(
    <>
      <Step title="Read" detail={undefined} open={false} onOpenChange={vi.fn<() => void>()} />
      <Step title="Read" detail={false} />
      <TurnLine time="4s" detail={undefined} open={false} onOpenChange={vi.fn<() => void>()} />
      <Notice detail={undefined}>Text</Notice>
    </>,
  );
  await expect.element(page.getByRole('button')).not.toBeInTheDocument();
});

test('a turn that waits says it with a tone, and nothing moves', async () => {
  await render(
    <>
      <TurnLine state="waiting" time="4s" />
      <TurnLine state="stopped" stateLabel="Interrupted" tone="warning" time="5s" />
    </>,
  );
  await expect.element(page.getByText('Waits for you')).toHaveAttribute('data-tone', 'attention');
  await expect.element(page.getByText('Interrupted')).toHaveAttribute('data-tone', 'warning');
  expect(document.querySelector('.nd-spinner')).toBeNull();
});

const lineOf = (part: Element | null): number => {
  // An element without a size on the line of the text gives the place of the line.
  const mark = Object.assign(document.createElement('span'), { className: 'line-mark' });
  mark.style.cssText = 'display: inline-block; width: 0; height: 0';
  part?.append(mark);
  const { bottom } = mark.getBoundingClientRect();
  mark.remove();
  return bottom;
};

test('all texts of a row stand on one line, and the mark is in its middle', async () => {
  for (const look of ['paper', 'transit'] as const) {
    setLook(look, 'light');
    const screen = await render(
      <StepList clocks>
        <Step clock="09:14" title="Read" result="3 lines" time="2s" detail="Text" />
      </StepList>,
    );
    const lines = ['clock', 'title', 'result', 'time'].map((name) =>
      lineOf(document.querySelector(`.nd-work-${name}`)),
    );
    expect(Math.max(...lines) - Math.min(...lines)).toBeLessThan(0.75);
    const mark = place('mark');
    const row = document.querySelector('.nd-work-line')?.getBoundingClientRect() ?? new DOMRect();
    expect((mark.top + mark.bottom) / 2).toBeCloseTo((row.top + row.bottom) / 2, 0);
    await screen.unmount();
  }
});

const cut = (name: string): boolean => {
  const part = document.querySelector(`.nd-work-${name}`);
  return (part?.scrollWidth ?? 0) > (part?.clientWidth ?? 0) + 1;
};

test('a long result is cut before the title, and a short one keeps all its letters', async () => {
  const title = 'Compared the invoices of January and February';
  const result = 'Two of the tests failed because the server was away for a long time';
  const screen = await render(
    <Room width={520}>
      <Step title={title} result={result} time="2s" />
    </Room>,
  );
  expect([cut('title'), cut('result')]).toEqual([false, true]);
  await screen.rerender(
    <Room width={520}>
      <Step title={title.repeat(2)} result="2 failed" time="2s" />
    </Room>,
  );
  expect([cut('title'), cut('result')]).toEqual([true, false]);
});

test('on a phone, a long result takes no room from the title', async () => {
  await render(
    <Room width={340}>
      <Step title="Compared the invoices" result={'A long result. '.repeat(9)} time="2s" />
    </Room>,
  );
  const title = document.querySelector('.nd-work-title');
  expect(title?.scrollWidth).toBeLessThanOrEqual(title?.clientWidth ?? 0);
  expect(place('time').right).toBeLessThanOrEqual(place('line').right + 1);
});

test('the parts below a step start at its title, also with a long clock', async () => {
  await render(
    <StepList clocks>
      <Step clock="9:05 AM" title="Read" detail="Text" defaultOpen below="Text" />
      <Step clock="10:00 AM" title="Read" />
    </StepList>,
  );
  const titles = [...document.querySelectorAll('.nd-work-title')].map(
    (title) => title.getBoundingClientRect().left,
  );
  expect(new Set(titles).size).toBe(1);
  for (const name of ['detail', 'below']) {
    const part = document.querySelector(`.nd-work-${name}`);
    const start = Number.parseFloat(part ? getComputedStyle(part).paddingInlineStart : '0');
    expect(place(name).left + start).toBeCloseTo(titles[0] ?? 0, 0);
  }
});

const color = (name: string): string => {
  const part = document.querySelector(`.nd-work-${name}`);
  return part ? getComputedStyle(part).color : '';
};

test('says its subject first, and can have a strong result', async () => {
  await render(<Step subject="Ada" title="asks for a month" result="March" strongResult detail="Text" />);
  await expect
    .element(page.getByRole('button', { name: 'Ada asks for a month Done March', exact: true }))
    .toBeVisible();
  // The pointer of an earlier test can be over the title.
  expect(color('result')).toBe(color('subject'));
});

const middle = (mark: Element | undefined): number => {
  const { top, bottom } = mark?.getBoundingClientRect() ?? new DOMRect();
  return (top + bottom) / 2;
};

test('a line joins the steps, and stops at a pause and at the end', async () => {
  await render(
    <StepList joined>
      <Step title="One" />
      <Step title="Two" detail="Text" defaultOpen />
      <Step title="Three" />
      <StepPause>2h without work</StepPause>
      <Step title="Four" />
    </StepList>,
  );
  const steps = [...document.querySelectorAll('.nd-work')];
  const lines = steps.map((step) => getComputedStyle(step, '::before'));
  expect(lines.map(({ content }) => content !== 'none')).toEqual([true, true, false, false]);
  // It ends in the middle of the next mark, also below a step that is open.
  const marks = [...document.querySelectorAll('.nd-work-mark')];
  const step = steps[1]?.getBoundingClientRect() ?? new DOMRect();
  expect(step.bottom - Number.parseFloat(lines[1]?.bottom ?? '0')).toBeCloseTo(middle(marks[2]), 0);
});

test('a notice without an icon starts at the edge of the text', async () => {
  await render(
    <Notice detail="More" defaultOpen>
      The connection was away.
    </Notice>,
  );
  expect(document.querySelector('.nd-work-mark')).toBeNull();
  expect(place('title').left).toBe(place('line').left);
  const detail = document.querySelector('.nd-work-detail');
  expect(detail ? getComputedStyle(detail).paddingInlineStart : '').toBe('0px');
});

test.each([
  ['paper', 390],
  ['transit', 390],
  ['transit', 800],
] as const)('the counts of lines in a result are complete in %s at %i px', async (look, width) => {
  setLook(look, 'light');
  await page.viewport(width, 600);
  await render(<Step title="Changed a file" result={<DiffCount added={12} removed={3} />} />);
  const [result, count] = ['.nd-work-result', '.nd-diff-plus'].map((part) =>
    document.querySelector(part)?.getBoundingClientRect(),
  );
  expect(count?.bottom).toBeLessThanOrEqual((result?.bottom ?? 0) + 0.5);
});

const centre = ({ top, height }: DOMRect): number => top + height / 2;

test.each([340, 390, 700])(
  'a step alone holds its result, and its buttons are on the line of the title: %i px',
  async (width) => {
    const step = (
      <Step
        title="Compared the invoices"
        result="12 files"
        time="2s"
        detail="Text"
        actions={<Button size="small">More</Button>}
      />
    );
    const screen = await render(<Room width={width}>{step}</Room>);
    const row = place('line');
    expect(place('result').bottom).toBeLessThanOrEqual(row.bottom);
    expect(Math.abs(centre(place('actions')) - centre(place('title')))).toBeLessThanOrEqual(1);
    const button = document.querySelector('.nd-work-actions .nd-button')?.getBoundingClientRect();
    expect(Math.abs(centre(button ?? new DOMRect()) - centre(place('title')))).toBeLessThanOrEqual(1);
    const { height } = row;
    await screen.rerender(
      <Room width={width}>
        <StepList>{step}</StepList>
      </Room>,
    );
    // Alone and in a list, a row has the same height.
    expect(place('line').height).toBe(height);
  },
);

test.runIf(server.browser === 'chromium')(
  'the buttons of steps have 44 px for a finger, on the line of the title',
  async () => {
    await page.viewport(390, 700);
    await finger(true);
    try {
      const actions = (
        <IconButton label="Copy">
          <FileIcon />
        </IconButton>
      );
      await render(
        <StepList>
          <Step title="Read" result="12 files" time="2s" detail="Text" actions={actions} />
          <Step title="Compared" result="3 files" time="2s" detail="Text" actions={actions} />
          <Step title="Wrote" time="2s" detail="Text" actions={actions} />
        </StepList>,
      );
      expect(small()).toEqual([]);
      for (const row of document.querySelectorAll('.nd-work')) {
        const [title, button] = ['.nd-work-title', '.nd-work-actions .nd-icon-button'].map((name) =>
          centre(row.querySelector(name)?.getBoundingClientRect() ?? new DOMRect()),
        );
        expect(Math.abs((title ?? 0) - (button ?? 99))).toBeLessThanOrEqual(1);
      }
    } finally {
      await finger(false);
    }
  },
);

const widthOf = (part: string): number => document.querySelector(part)?.getBoundingClientRect().width ?? 0;

test('a strong result is the answer to its title, so the title is cut first', async () => {
  await page.viewport(560, 700);
  const [title, answer] = [
    'Which of the two forms do you want for the settings of a new project on a phone?',
    'The one with the sheet at the bottom',
  ];
  const widths = async (strong: boolean): Promise<{ title: number; result: number; line: number }> => {
    const screen = await render(<Step title={title} result={answer} strongResult={strong} detail="Text" />);
    const found = {
      title: widthOf('.nd-work-title'),
      result: widthOf('.nd-work-result'),
      line: widthOf('.nd-work-line'),
    };
    await screen.unmount();
    return found;
  };
  const [normal, strong] = [await widths(false), await widths(true)];
  expect(normal.result).toBeLessThan(80);
  // Its words are complete, and it takes no more than 60 % of the line.
  expect(strong.result).toBeGreaterThan(200);
  expect(strong.result).toBeLessThanOrEqual(strong.line * 0.6 + 1);
  expect(strong.title).toBeLessThan(normal.title);
});

const box = (element: Element | null | undefined): DOMRect => {
  if (!element) throw new Error('No element');
  return element.getBoundingClientRect();
};

const lanes = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.nd-lane')];

const near = (one: [number, number], two: [number, number]): void => {
  expect(one[0]).toBeCloseTo(two[0], 0);
  expect(one[1]).toBeCloseTo(two[1], 0);
};

/** The start and the width of a bar in pixels, from the start of its lane. */
const bar = (at: number): [number, number] => {
  const { insetInlineStart, inlineSize } = getComputedStyle(lanes()[at] ?? document.body, '::before');
  return [parseFloat(insetInlineStart), parseFloat(inlineSize)];
};

describe('a list with a scale', () => {
  const head = { text: '6 steps', failed: '1 failed', from: '14:01', to: 'now', total: '10s' };
  const steps = [
    <Step key="a" title="Read" at={0} took={2500} time="2s" result="41 hits" />,
    <Step key="b" title="Edited" at={5000} took={1} barTone="success" result="A result of some words" />,
    <Step key="c" title="Ran" at={5000} took={5000} state="failed" time="5s" detail="The output" />,
    <Step key="d" title="Runs" at={7500} state="running" time="2s" />,
    <Step key="e" title="Asks" at={10_000} state="waiting" time="0s" />,
    <Step key="f" title="Not started" />,
  ];
  const list = (
    <StepList scale={{ length: 10_000 }} head={head}>
      {steps}
    </StepList>
  );

  test.each(['ltr', 'rtl'])('puts each bar at its time, %s', async (dir) => {
    document.documentElement.dir = dir;
    await render(<Room width={720}>{list}</Room>);
    expect(lanes()).toHaveLength(6);
    near(bar(0), [0, 44]);
    near(bar(1), [88, 3]);
    near(bar(2), [88, 88]);
    // Without a time, a step that runs goes to the end.
    near(bar(3), [132, 44]);
    // A bar at the end stays in the lane.
    near(bar(4), [173, 3]);
    expect(bar(5)[1] || 0).toBe(0);
    // All lanes have one place, also in a row without a time or a result, and the head stands above them.
    const start = dir === 'rtl' ? 'right' : 'left';
    const end = dir === 'rtl' ? 'left' : 'right';
    for (const side of ['left', 'right'] as const)
      expect(new Set(lanes().map((lane) => Math.round(box(lane)[side]))).size).toBe(1);
    const gap = dir === 'rtl' ? -10 : 10;
    expect(box(document.querySelector('.nd-lane-from'))[start]).toBeCloseTo(box(lanes()[0])[start] + gap, 0);
    expect(box(document.querySelector('.nd-lane-to'))[end]).toBeCloseTo(box(lanes()[0])[end], 0);
    // The results end at one place too.
    const ends = [...document.querySelectorAll('.nd-work-result')].map((part) => Math.round(box(part)[end]));
    expect(new Set(ends).size).toBe(1);
    await expectNoFaults();
  });

  test('has the color of the state, or of the application', async () => {
    await render(<Room width={720}>{list}</Room>);
    expect(lanes().map((lane) => lane.dataset['tone'])).toEqual([
      undefined,
      'success',
      'danger',
      'work',
      'attention',
      undefined,
    ]);
    setLook('transit', 'dark');
    await expectNoFaults();
  });

  test('a new length moves the bars and draws no row again', async () => {
    const drawn = vi.fn<() => void>();
    const Counted = ({ at }: { at: number }): ReactElement => {
      drawn();
      return <Step title="Run" at={at} took={1000} />;
    };
    const rows = [0, 1000, 2000].map((at) => <Counted key={at} at={at} />);
    const growing = (length: number): ReactElement => (
      <Room width={720}>
        <StepList scale={{ length }}>{rows}</StepList>
      </Room>
    );
    const screen = await render(growing(4000));
    near(bar(2), [88, 44]);
    const before = drawn.mock.calls.length;
    const changes: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const { target, attributeName } of records)
        changes.push(`${target.nodeName} ${attributeName ?? ''}`);
    });
    observer.observe(screen.container, { subtree: true, childList: true, attributes: true });
    await screen.rerender(growing(8000));
    near(bar(2), [44, 22]);
    // Less than half a pixel does not go to the page.
    await screen.rerender(growing(8020));
    await expect.poll(() => changes).toEqual(['UL style']);
    expect(drawn).toHaveBeenCalledTimes(before);
    observer.disconnect();
  });

  test('a narrow list has the times and no lanes', async () => {
    await render(<Room width={690}>{list}</Room>);
    for (const part of ['.nd-lane-from', '.nd-lane-to'])
      expect(document.querySelector(part)?.getClientRects(), part).toHaveLength(0);
    for (const lane of lanes()) {
      expect(box(lane).width).toBe(0);
      expect(getComputedStyle(lane, '::before').content).toBe('none');
    }
    await expect.element(page.getByText('10s')).toBeVisible();
    await expect.element(page.getByText('5s', { exact: true })).toBeVisible();
    await expectNoFaults();
  });

  test.each([340, 690])(
    'has one line for each step in %i px, with the results at one place',
    async (width) => {
      await render(<Room width={width}>{list}</Room>);
      const rows = [...document.querySelectorAll('.nd-work')].map((row) => box(row).height);
      const height = matchMedia('(pointer: coarse)').matches ? 44 : 30;
      expect(rows).toEqual(rows.map(() => height));
      // "Read" has a time, and "Edited" has none.
      const ends = [...document.querySelectorAll('.nd-work-result')].map((part) =>
        Math.round(box(part).right),
      );
      expect(ends.length).toBeGreaterThan(2);
      expect(new Set(ends).size).toBe(1);
    },
  );

  test('the head has the number of the steps in strong letters and the failures in their color', async () => {
    await render(<Room width={720}>{list}</Room>);
    const [text, failed] = ['.nd-lane-text', '.nd-lane-failed'].map((part) => {
      const style = getComputedStyle(document.querySelector(part) ?? document.body);
      return { fontWeight: style.fontWeight, color: style.color };
    });
    expect(document.querySelector('.nd-lane-text')?.textContent).toBe('6 steps, 1 failed');
    expect(text?.fontWeight).toBe('600');
    expect(failed).toEqual({ fontWeight: '400', color: 'rgb(170, 11, 33)' });
  });

  test.each([340, 600, 720])('the cause of a failure gives way after its title, in %i px', async (width) => {
    const cause = 'Error: the server said 403';
    const row = (key: string, props: object): ReactElement => (
      <Step
        key={key}
        subject="Fetched"
        title="example.com/docs/reference/of/the/interface/with/a/long/path"
        state="failed"
        tone="danger"
        time="2s"
        at={0}
        result={cause}
        {...props}
      />
    );
    await render(
      <Room width={width}>
        <StepList scale={{ length: 10_000 }}>
          {row('press', { detail: 'The output' })}
          {row('control', { detail: 'The output', control: <a href="#a">A link</a> })}
          {row('short', { title: 'a.md' })}
          {row('long', { result: cause.repeat(9) })}
        </StepList>
      </Room>,
    );
    const rows = [...document.querySelectorAll('.nd-work')];
    for (const [at, line] of rows.entries()) {
      const [title, result, whole] = ['.nd-work-title', '.nd-work-result', '.nd-work-line'].map(
        (part) => line.querySelector(part) ?? line,
      );
      const share = box(title).width / box(whole).width;
      const isCut = (result?.scrollWidth ?? 0) > (result?.clientWidth ?? 0) + 1;
      expect(box(result).right, String(at)).toBeLessThanOrEqual(box(whole).right + 0.5);
      expect(box(result).left, String(at)).toBeGreaterThanOrEqual(box(title).right);
      if (at === 2) expect(box(title).width).toBeLessThan(130);
      // The title gave its room until two fifths. Only then is the cause cut.
      else if (isCut) expect(share, String(at)).toBeLessThan(0.42);
      if (at === 0 && width === 720) expect(isCut).toBe(false);
      if (at === 3) expect(share).toBeGreaterThan(0.38);
    }
  });

  test('a step says its state one time', async () => {
    await render(
      <StepList>
        <Step subject="Running" title="the tests" state="running" detail="a" />
        <Step title={<b>Running the lint</b>} state="running" detail="a" />
        <Step title="Runs the build" state="running" detail="a" />
      </StepList>,
    );
    for (const name of ['Running the tests', 'Running the lint', 'Runs the build Running'])
      await expect.element(page.getByRole('button', { name, exact: true })).toBeVisible();
  });

  test.runIf(server.browser === 'chromium')('with a finger, a row has its time and its buttons', async () => {
    await finger(true);
    try {
      await render(
        <Room width={340}>
          <StepList scale={{ length: 10_000 }}>
            <Step
              subject="Fetched"
              title="example.com/docs/reference/of/the/interface"
              state="failed"
              tone="danger"
              result="Error: the server said 403"
              time="2s"
              detail="a"
              actions={
                <IconButton label="More" size="tiny">
                  <FileIcon />
                </IconButton>
              }
            />
          </StepList>
        </Room>,
      );
      const time = document.querySelector('.nd-work-time');
      const button = page.getByRole('button', { name: 'More' }).element();
      button.focus();
      expect(getComputedStyle(time ?? document.body).opacity).toBe('1');
      expect(box(time).width).toBeGreaterThan(10);
      expect(box(time).right).toBeLessThanOrEqual(box(button).left);
      expect(getComputedStyle(button).visibility).toBe('visible');
    } finally {
      await finger(false);
    }
  });

  test('an open step has the complete width, and a screen reader hears the state and the time', async () => {
    await render(<Room width={720}>{list}</Room>);
    const button = page.getByRole('button', { name: 'Ran Failed 5s', exact: true });
    await button.click();
    const detail = document.querySelector('.nd-work-detail');
    expect(box(detail).right).toBeCloseTo(box(document.querySelector('.nd-work-list')).right, 0);
    expect(box(detail).top).toBeGreaterThanOrEqual(box(button.element()).bottom - 1);
    expect(detail?.querySelector('.nd-lane')).toBeNull();
  });

  test('a list without a scale has no lane, also with the numbers', async () => {
    await render(<StepList>{steps}</StepList>);
    expect(lanes()).toHaveLength(0);
  });
});
