import './setup.ts';
import { Button, Duration } from '@nodaic/ui';
import type { ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { clockState } from '../../ui/src/components/clock.ts';
import { Conversation, Message, Step, StepList, TurnLine, type TurnState } from '../src/index.ts';
import { finger, small } from '../../ui/tests/finger.ts';
import { outside, word } from './outside.ts';
import { expectNoFaults, setLook } from './setup.ts';

const states: readonly TurnState[] = ['running', 'done', 'stopped', 'failed'];
const changes = { files: 2, added: 52, removed: 3 };

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(800, 900);
});
afterEach(() => document.documentElement.removeAttribute('dir'));

test('says the facts of a turn, and a press opens the details', async () => {
  const detail = vi.fn<() => ReactElement>(() => (
    <StepList>
      <Step title="Read" />
    </StepList>
  ));
  await render(
    <TurnLine time={<Duration value={1_680_000} short />} changes={changes} detail={detail}>
      Tests passed
    </TurnLine>,
  );
  const line = page.getByRole('button', { name: /^28m · 2 files\s+52 added, 3 removed\s*· Tests passed$/u });
  await expect.element(line).toHaveAttribute('aria-expanded', 'false');
  expect(detail).not.toHaveBeenCalled();
  await line.click();
  await expect.element(page.getByRole('listitem')).toBeVisible();
});

test('says what a press does after the facts, and nobody sees it', async () => {
  const screen = await render(<TurnLine time="28s" pressLabel="Show the details" detail="Text" />);
  const button = screen.getByRole('button');
  await expect.element(button).toHaveAccessibleName('28s. Show the details');
  expect(document.querySelector('.nd-turn-press')?.getBoundingClientRect().width).toBe(0);
});

test('the application can show the details at a different place', async () => {
  const open = vi.fn<(open: boolean) => void>();
  await render(<TurnLine time="4s" detailPlace="elsewhere" open={false} onOpenChange={open} />);
  await page.getByRole('button').click();
  expect(open).toHaveBeenCalledExactlyOnceWith(true);
});

test('other buttons are beside the button of the line', async () => {
  const undo = vi.fn<() => void>();
  const open = vi.fn<(open: boolean) => void>();
  await render(
    <TurnLine time="4s" detail="Text" onOpenChange={open} actions={<Button onClick={undo}>Undo</Button>} />,
  );
  await page.getByRole('button', { name: 'Undo' }).click();
  expect([undo.mock.calls.length, open.mock.calls.length]).toEqual([1, 0]);
});

test('keeps its button, its focus and its height from running to done, and does not say the live time', async () => {
  const screen = await render(
    <TurnLine state="running" doing="Runs the tests" time={<Duration since={Date.now()} />} detail="Text" />,
  );
  const button = page.getByRole('button', { name: 'Runs the tests', exact: true });
  await expect.element(button).toBeVisible();
  const element = button.element();
  if (element instanceof HTMLElement) element.focus();
  const height = document.querySelector('.nd-turn')?.getBoundingClientRect().height;
  // The time, and the mark as soon as it is in view
  await expect.poll(() => clockState().waiting).toBe(2);
  for (const state of ['done', 'stopped', 'failed'] as const) {
    await screen.rerender(
      <TurnLine state={state} time={<Duration value={1200} />} changes={changes} detail="Text" />,
    );
    expect(document.activeElement).toBe(element);
    expect(document.querySelector('.nd-turn')?.getBoundingClientRect().height).toBe(height);
  }
  expect(clockState().waiting).toBe(0);
});

test('the changes are a button of their own, and the arrow is after them', async () => {
  const [open, show] = [vi.fn<(open: boolean) => void>(), vi.fn<() => void>()];
  await render(
    <TurnLine time="28m" changes={{ ...changes, onOpen: show }} detail="Text" onOpenChange={open}>
      Tests passed
    </TurnLine>,
  );
  const line = page.getByRole('button', { name: '28m · Tests passed', exact: true });
  const files = page.getByRole('button', { name: /^2 files\s+52 added, 3 removed$/u });
  await files.click();
  expect([open.mock.calls.length, show.mock.calls.length]).toEqual([0, 1]);
  const lead = document.querySelector('.nd-turn-lead')?.getBoundingClientRect() ?? new DOMRect();
  expect(files.element().getBoundingClientRect().right).toBeLessThan(lead.right - 10);
  expect(line.element().getBoundingClientRect().right).toBeLessThan(
    files.element().getBoundingClientRect().left,
  );
  // The place of the arrow is a part of the button of the line.
  await page.elementLocator(document.querySelector('.nd-turn-lead') ?? document.body).click({
    position: { x: lead.width - 4, y: 14 },
  });
  expect([open.mock.calls.length, show.mock.calls.length]).toEqual([1, 1]);
});

const arrow = (part: string): string => {
  const element = document.querySelector(part);
  return element ? getComputedStyle(element, '::after').opacity : '';
};

test('the arrow shows with the pointer and with the focus, and moves nothing', async () => {
  await render(
    <>
      <Button>Before</Button>
      <TurnLine time="4s" detail="Text" />
      <Step title="Read" detail="Text" />
    </>,
  );
  const width = document.querySelector('.nd-turn-lead')?.getBoundingClientRect().width;
  for (const part of ['.nd-turn-lead', '.nd-work-line']) {
    await userEvent.hover(page.getByRole('button', { name: 'Before' }));
    // Quiet, but always there: without it, the line looks like a text.
    expect(arrow(part)).toBe('0.6');
    await userEvent.hover(page.elementLocator(document.querySelector(part) ?? document.body));
    expect(arrow(part)).toBe('1');
  }
  await userEvent.hover(page.getByRole('button', { name: 'Before' }));
  document.querySelector<HTMLElement>('button')?.focus();
  await userEvent.keyboard('{Tab}');
  expect([arrow('.nd-turn-lead'), arrow('.nd-work-line')]).toEqual(['1', '0.6']);
  expect(document.querySelector('.nd-turn-lead')?.getBoundingClientRect().width).toBe(width);
});

test.each(['paper', 'transit'] as const)(
  'the words and the time of a line that runs stand on one line: %s',
  async (look) => {
    setLook(look, 'light');
    await page.viewport(1280, 700);
    await render(
      <TurnLine
        state="running"
        doing="Reads the files"
        time={<Duration since={Date.now()} />}
        detail="Text"
        // Hidden words must not move the others.
        pressLabel="Show the steps"
      />,
    );
    const [words = 0, time = 1] = ['.nd-turn-text', '.nd-turn-time'].map((name) => {
      const mark = document.createElement('span');
      mark.style.cssText = 'display: inline-block; width: 0; height: 0';
      document.querySelector(name)?.append(mark);
      const { bottom } = mark.getBoundingClientRect();
      mark.remove();
      return bottom;
    });
    expect(Math.abs(words - time)).toBeLessThan(0.1);
  },
);

/** The color of a token of the look. */
const token = (name: string): string => {
  const probe = document.body.appendChild(document.createElement('i'));
  probe.style.color = `var(${name})`;
  const { color: found } = getComputedStyle(probe);
  probe.remove();
  return found;
};

test('only the words and the points of a line that runs have a color', async () => {
  // The mouse of the test before can lie on the line, and then its words are stronger.
  document.documentElement.style.pointerEvents = 'none';
  onTestFinished(() => {
    document.documentElement.style.pointerEvents = '';
  });
  await render(
    <TurnLine state="running" doing="Reads" time="4s" detail="Text">
      A fact
    </TurnLine>,
  );
  const live = color(page.getByText('Reads').element());
  // Both are the color of running work. The words are darker, so that a person can read them on each ground.
  expect([live, color(document.querySelector('.nd-spinner'))]).toEqual([
    token('--nd-work-text'),
    token('--nd-work-point'),
  ]);
  expect(color(document.querySelector('.nd-turn-time'))).not.toBe(live);
  expect(color(document.querySelector('.nd-turn-text'))).toBe(color(document.querySelector('.nd-turn-time')));
});

test.each(['ltr', 'rtl'])('never goes to a second line, and cuts the last part, %s', async (dir) => {
  document.documentElement.dir = dir;
  for (const width of ['w320', 'w700']) {
    const screen = await render(
      <div className={width}>
        {states.map((state) => (
          <TurnLine
            key={state}
            state={state}
            doing={word}
            time="1m 12s"
            changes={changes}
            detail="Text"
            actions={<Button size="tiny">Undo</Button>}
          >
            {word}
          </TurnLine>
        ))}
      </div>,
    );
    const box = screen.container.querySelector(`.${width}`);
    if (!box) throw new Error('No box');
    expect(outside(box)).toEqual([]);
    expect(
      new Set([...box.querySelectorAll('.nd-turn')].map((one) => one.getBoundingClientRect().height)),
    ).toEqual(new Set([28]));
    // The live time stays.
    const time = box.querySelector('.nd-turn-time');
    expect(time?.scrollWidth).toBe(time?.clientWidth);
    await screen.unmount();
  }
});

describe.each([
  ['paper', 'light'],
  ['transit', 'dark'],
])('%s %s', (look, scheme) => {
  test('has no accessibility fault', async () => {
    setLook(look, scheme);
    await render(
      states.map((state) => (
        <TurnLine key={state} state={state} time="4s" changes={changes} detail="Text" defaultOpen />
      )),
    );
    await expectNoFaults();
  });
});

const many = (running: boolean): ReactElement => (
  <Conversation>
    {Array.from({ length: 1000 }, (_, index) => {
      const live = running && index === 999;
      return (
        <Message key={index} from="assistant">
          <TurnLine
            state={live ? 'running' : 'done'}
            time={live ? <Duration since={0} /> : <Duration value={index * 1000} />}
            changes={changes}
            detail={() => {
              throw new Error('A closed line makes no content');
            }}
          />
          <p>The answer</p>
        </Message>
      );
    })}
  </Conversation>
);

test('1,000 messages with a line use one clock and are fast', async () => {
  const start = performance.now();
  const screen = await render(<div className="box">{many(true)}</div>);
  document.body.getBoundingClientRect();
  const first = performance.now() - start;
  const elements = screen.container.querySelectorAll('*').length;
  expect(clockState()).toEqual({ waiting: 1, running: true });
  const before = performance.now();
  await screen.rerender(<div className="box">{many(false)}</div>);
  document.body.getBoundingClientRect();
  const change = performance.now() - before;
  expect(clockState()).toEqual({ waiting: 0, running: false });
  console.info(
    `1000 lines: ${String(elements)} elements, ${first.toFixed(0)} ms, change ${change.toFixed(0)} ms`,
  );
  expect(elements).toBeLessThan(1000 * 14);
  expect(first).toBeLessThan(4000);
  expect(change).toBeLessThan(1500);
});

function color(part: Element | null): string {
  return part ? getComputedStyle(part).color : '';
}

const nothing = (): void => undefined;
test('the changes say that they open a dialog only if the application says so', async () => {
  const screen = await render(
    <TurnLine time="4s" changes={{ files: 2, onOpen: nothing, opens: 'dialog' }} />,
  );
  const button = page.getByRole('button', { name: '2 files' });
  await expect.element(button).toHaveAttribute('aria-haspopup', 'dialog');
  await screen.rerender(<TurnLine time="4s" changes={{ files: 2, onOpen: nothing }} />);
  await expect.element(button).not.toHaveAttribute('aria-haspopup');
});

test.runIf(server.browser === 'chromium')(
  'a finger has 44 px for a very short time before the changes, and the arrow is quiet',
  async () => {
    await page.viewport(390, 700);
    await finger(true);
    onTestFinished(() => finger(false));
    await render(
      <>
        <TurnLine time="4s" detail="Text" changes={{ files: 1, added: 1, removed: 1, onOpen: nothing }} />
        <TurnLine time="<1s" detail="Text" changes={{ files: 1, onOpen: nothing }} />
      </>,
    );
    expect(small()).toEqual([]);
    const lead = document.querySelector('.nd-turn-lead');
    expect(lead && getComputedStyle(lead, '::after').opacity).toBe('0.6');
  },
);

test('the word of a turn that stopped has the color of a text, and its facts are quiet', async () => {
  await render(<TurnLine state="stopped" time="4s" detail="Text" />);
  // The pointer of an earlier test can be over the line, and then all of it is in the color of a text.
  await userEvent.hover(document.documentElement, { position: { x: 790, y: 890 } });
  const [state, line] = ['.nd-turn-state', '.nd-turn-text'].map((part) =>
    color(document.querySelector(part)),
  );
  expect(state).not.toBe(line);
  expect(state).toBe(getComputedStyle(document.body).color);
});
