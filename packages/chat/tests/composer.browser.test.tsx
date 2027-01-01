import { createRef, useRef, useState, type ComponentProps, type ReactElement, type ReactNode } from 'react';
import { Button, IconButton, MenuItem, SearchIcon, Text, TextInput } from '@nodaic/ui';
import { beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { finger } from '../../ui/tests/finger.ts';
import {
  Composer,
  Conversation,
  FileCard,
  Message,
  Step,
  StepList,
  Suggestions,
  type ComposerLive,
  type ComposerMark,
  type ComposerProps,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import './story.css';
import { commands, people } from './story.tsx';

const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
/** A new question takes no answer before this. */
const canAnswer = (): Promise<void> => wait(520);
const nothing = (): void => undefined;
type Send = (text: string) => void;

function frame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });
}

/** The left and the right side of each button. */
function sidesOf(...names: string[]): number[] {
  return names.flatMap((name) => {
    const { left, right } = page.getByRole('button', { name, exact: true }).element().getBoundingClientRect();
    return [left, right];
  });
}

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
/** A page with other controls, which gives the focus to its composer. */
function Raised(): ReactElement {
  const ref = useRef<HTMLTextAreaElement>(null);
  const focus = (): void => ref.current?.focus();
  return (
    <div>
      <button type="button" onClick={focus} onKeyDown={(event) => event.key === '/' && focus()}>
        Open
      </button>
      <input aria-label="Search" onKeyDown={(event) => event.key === 'x' && focus()} />
      <Composer onSend={nothing} raised textArea={{ ref }} />
    </div>
  );
}

/** The width of the line that shows the focus. */
function edge(): string {
  const { outlineStyle, outlineWidth } = getComputedStyle(find('.nd-composer'));
  return outlineStyle === 'none' ? '' : outlineWidth;
}

/** The field has the focus with its calm ring, and without the strong line. */
function calm(): boolean {
  return edge() === '' && /0px 0px 0px [2-9]px/.test(getComputedStyle(find('.nd-composer')).boxShadow);
}

function area(): HTMLTextAreaElement {
  const element = find('textarea');
  if (!(element instanceof HTMLTextAreaElement)) throw new Error('No text area');
  return element;
}
const placeOf = (name: string): DOMRect => find(`.nd-composer-${name}`).getBoundingClientRect();
const field = page.getByRole('textbox', { name: 'Message' });
const button = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('button', { name });

const spot = (name: string): DOMRect => button(name).element().getBoundingClientRect();
const middle = ({ top, bottom }: DOMRect): number => (top + bottom) / 2;

/** Files as a drag or the clipboard gives them. Firefox leaves out the data of an event that a script makes. */
function withFiles(type: string, text?: string): Event {
  const data = new DataTransfer();
  data.items.add(new File(['picture'], 'shot.png', { type: 'image/png' }));
  if (text !== undefined) data.setData('text/plain', text);
  const paste = type === 'paste';
  const event = new (paste ? ClipboardEvent : DragEvent)(type, { bubbles: true, cancelable: true });
  Object.defineProperty(event, paste ? 'clipboardData' : 'dataTransfer', { value: data });
  return event;
}

describe('sending', () => {
  test('the main button is round and has the color of the look, also without a text', async () => {
    await render(<Composer onSend={nothing} />);
    const send = page.getByRole('button', { name: 'Send' });
    const look = (): string[] => {
      const { width, height } = send.element().getBoundingClientRect();
      const { borderTopLeftRadius, backgroundColor } = getComputedStyle(send.element());
      expect(width).toBe(height);
      expect(Number.parseFloat(borderTopLeftRadius)).toBeGreaterThanOrEqual(width / 2);
      return backgroundColor.match(/[\d.]+/g) ?? [];
    };
    const quiet = look();
    await userEvent.fill(page.getByRole('textbox'), 'A question');
    await expect.element(send).toBeEnabled();
    for (const animation of send.element().getAnimations()) animation.finish();
    const [red, green, blue] = look().map(Number);
    // It is the same color with less strength. A mixed color has parts from 0 to 1.
    expect(quiet.slice(0, 3).map((part) => Math.round(Number(part) * 255))).toEqual([red, green, blue]);
  });

  test('stop and send stand side by side while an answer arrives', async () => {
    const send = vi.fn<Send>();
    const stop = vi.fn<() => void>();
    await render(<Composer onSend={send} running onStop={stop} sendWhileRunning />);
    await userEvent.type(field, 'And the costs?{Enter}');
    expect(send).toHaveBeenCalledExactlyOnceWith('And the costs?');
    await button('Stop').click();
    expect(stop).toHaveBeenCalledOnce();
    await expect.element(button('Send')).toBeDisabled();
  });

  test.each([1000, 390, 320])(
    'stop has 24 px to send, and none of them moves with the first letter: %i px',
    async (width) => {
      await page.viewport(width, 700);
      await render(<Composer onSend={nothing} running onStop={nothing} sendWhileRunning onFiles={nothing} />);
      const before = sidesOf('Stop', 'Send');
      expect((before[2] ?? 0) - (before[1] ?? 0)).toBe(24);
      await page.getByRole('textbox').fill('a');
      expect(sidesOf('Stop', 'Send')).toEqual(before);
    },
  );

  test('Ctrl+Enter sends in the second way, and the menu has all of them', async () => {
    const [send, queue, later] = [vi.fn<Send>(), vi.fn<Send>(), vi.fn<Send>()];
    const ways = [
      { label: 'Put it in the queue', onSend: queue },
      { label: 'Send it later', onSend: later },
    ];
    const screen = await render(<Composer onSend={send} sendOptions={ways} />);
    await userEvent.type(field, 'One{Control>}{Enter}{/Control}');
    expect(queue).toHaveBeenCalledExactlyOnceWith('One');
    await expect.element(field).toHaveValue('');
    await userEvent.type(field, 'Two{Meta>}{Enter}{/Meta}');
    expect(queue).toHaveBeenLastCalledWith('Two');
    await userEvent.type(field, 'Three');
    await button('More ways to send').click();
    await expect.element(page.getByRole('menuitem', { name: 'Put it in the queue' })).toBeVisible();
    await page.getByRole('menuitem', { name: 'Send it later' }).click();
    expect(later).toHaveBeenCalledExactlyOnceWith('Three');
    expect(send).not.toHaveBeenCalled();
    // If Enter starts a line, Ctrl+Enter is the first way.
    await screen.rerender(<Composer onSend={send} sendOptions={ways} sendOnEnter={false} />);
    await userEvent.type(field, 'Four{Control>}{Enter}{/Control}');
    expect(send).toHaveBeenCalledExactlyOnceWith('Four');
    await userEvent.type(field, 'Five{Control>}{Shift>}{Enter}{/Shift}{/Control}');
    expect(queue).toHaveBeenLastCalledWith('Five');
  });

  test('a message that cannot go out says why', async () => {
    const send = vi.fn<Send>();
    const screen = await render(
      <Composer onSend={send} defaultValue="Hello" canSend={false} reason="A file still loads." />,
    );
    await expect.element(button('Send')).toHaveAttribute('aria-disabled', 'true');
    await userEvent.click(field);
    await userEvent.keyboard('{Enter}');
    expect(send).not.toHaveBeenCalled();
    await expect.element(page.getByText('A file still loads.')).toBeVisible();
    await expectNoFaults();
    await userEvent.keyboard('!');
    await expect.element(page.getByText('A file still loads.')).not.toBeInTheDocument();
    await button('Send').click({ force: true });
    await expect.element(page.getByRole('tooltip')).toHaveTextContent('A file still loads.');
    // The application permits a message without a text.
    await screen.rerender(<Composer onSend={send} defaultValue="Hello" canSend />);
    await userEvent.clear(field);
    await userEvent.keyboard('{Enter}');
    expect(send).toHaveBeenCalledExactlyOnceWith('');
  });

  test('the button keeps its width while the message is on its way', async () => {
    const send = vi.fn<Send>();
    const all = { onSend: send, sendLabel: 'Answer', defaultValue: 'Yes' };
    const screen = await render(<Composer {...all} />);
    const { width } = button('Answer').element().getBoundingClientRect();
    await screen.rerender(<Composer {...all} busy />);
    expect(button('Answer').element().getBoundingClientRect().width).toBe(width);
    await userEvent.click(field);
    await userEvent.keyboard('{Enter}');
    expect(send).not.toHaveBeenCalled();
    await expect.element(field).toHaveValue('Yes');
  });
});

describe('the text area', () => {
  test('the application has its element, and gets a key first', async () => {
    const send = vi.fn<Send>();
    const target = createRef<HTMLTextAreaElement>();
    const events: string[] = [];
    await render(
      <Composer
        onSend={send}
        defaultValue="Hello"
        textArea={{
          ref: target,
          id: 'draft',
          'aria-describedby': 'help',
          onKeyDown: (event) => {
            events.push(event.key);
            if (event.key === 'Enter') event.preventDefault();
          },
          onFocus: () => events.push('focus'),
          onBlur: () => events.push('blur'),
          onSelect: () => events.push('select'),
        }}
      />,
    );
    expect(target.current).toBe(area());
    expect(area().id).toBe('draft');
    expect(area().getAttribute('aria-describedby')).toBe('help');
    await userEvent.click(field);
    await userEvent.keyboard('{Enter}');
    area().setSelectionRange(0, 2);
    await expect.poll(() => events).toContain('select');
    area().blur();
    expect(send).not.toHaveBeenCalled();
    expect(events).toEqual(expect.arrayContaining(['focus', 'Enter', 'blur']));
  });

  test('an empty field takes the suggestion with the right arrow or End', async () => {
    const change = vi.fn<Send>();
    await render(<Composer onSend={nothing} onValueChange={change} ghostText="Run the tests again." />);
    await userEvent.click(field);
    await userEvent.keyboard('{Shift>}{ArrowRight}{/Shift}');
    await expect.element(field).toHaveValue('');
    await expectNoFaults();
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(field).toHaveValue('Run the tests again.');
    expect(change).toHaveBeenLastCalledWith('Run the tests again.');
    expect(area().selectionStart).toBe(20);
    await userEvent.clear(field);
    await userEvent.keyboard('{End}');
    await expect.element(field).toHaveValue('Run the tests again.');
    // With a finger, there is no arrow key.
    await userEvent.clear(field);
    await button('Take the suggestion').click();
    await expect.element(field).toHaveValue('Run the tests again.');
    // It is in the text, so nothing shows it a second time.
    await expect.element(button('Take the suggestion')).not.toBeInTheDocument();
  });

  test.each([false, true])('a long suggestion takes two lines or less, inline: %s', async (inline) => {
    await page.viewport(420, 700);
    const long = 'Run all tests again and write a report about each one that failed. '.repeat(5).trim();
    const screen = await render(<Composer onSend={nothing} inline={inline} />);
    const box = find('.nd-composer-field');
    const line = Number.parseFloat(getComputedStyle(area()).lineHeight);
    const empty = box.offsetHeight;
    await screen.rerender(<Composer onSend={nothing} inline={inline} ghostText={long} />);
    expect(box.offsetHeight).toBeLessThanOrEqual(inline ? Math.ceil(empty + line) : empty);
    const hint = find('.nd-composer-hint');
    expect(hint.offsetHeight).toBeLessThanOrEqual(Math.ceil(2 * line));
    expect(hint.scrollHeight).toBeGreaterThan(hint.clientHeight);
    // It starts where the text starts.
    const text =
      area().getBoundingClientRect().left + Number.parseFloat(getComputedStyle(area()).paddingLeft);
    expect(hint.getBoundingClientRect().left).toBeCloseTo(text, 0);
    await expect
      .element(field)
      .toHaveAccessibleDescription(`Suggestion: ${long} Press the right arrow key to take it.`);
    await expectNoFaults();
    await userEvent.click(field);
    await userEvent.keyboard('{ArrowRight}');
    await expect.element(field).toHaveValue(long);
    expect(box.offsetHeight).toBeGreaterThan(empty + 2 * line);
  });

  test('starts with two lines, and is not higher than a part of the window', async () => {
    await page.viewport(800, 600);
    await render(<Composer onSend={nothing} defaultValue="One" />);
    const line = Number.parseFloat(getComputedStyle(area()).lineHeight);
    const box = find('.nd-composer-field');
    expect(box.offsetHeight).toBeGreaterThanOrEqual(Math.floor(2 * line));
    await userEvent.fill(field, Array.from({ length: 200 }, (_, index) => `Line ${index}`).join('\n'));
    expect(box.offsetHeight).toBe(240);
    // The keyboard of a phone makes the visible part smaller.
    const view = window.visualViewport;
    if (!view) throw new Error('No visual viewport');
    Object.defineProperty(view, 'height', { value: 300, configurable: true });
    try {
      view.dispatchEvent(new Event('resize'));
      expect(box.offsetHeight).toBe(120);
    } finally {
      Reflect.deleteProperty(view, 'height');
      view.dispatchEvent(new Event('resize'));
    }
    expect(box.offsetHeight).toBe(240);
  });

  test('the cursor stays in view in a long text', async () => {
    await page.viewport(800, 600);
    const long = Array.from({ length: 200 }, (_, index) => `Line ${index}`).join('\n');
    await render(<Composer onSend={nothing} defaultValue={long} />);
    const box = find('.nd-composer-field');
    area().focus();
    area().setSelectionRange(long.length, long.length);
    await userEvent.keyboard('a');
    await expect.poll(() => box.scrollHeight - box.scrollTop - box.clientHeight).toBeLessThan(12);
    area().setSelectionRange(0, 0);
    await userEvent.keyboard('b');
    await expect.poll(() => box.scrollTop).toBeLessThan(12);
  });
});

const words = (text: string): ComposerMark[] =>
  [...text.matchAll(/[/@]\w+/g)].map((word) => ({
    from: word.index,
    to: word.index + word[0].length,
    tone: word[0].startsWith('/') ? 'info' : 'success',
  }));

const wrong = (): ComposerMark[] => [
  { from: 4, to: 2 },
  { from: 90, to: 99 },
  { from: Number.NaN, to: 2 },
  { from: 0, to: 3 },
  { from: 1, to: 5 },
];

describe('marks in the text', () => {
  const long = Array.from(
    { length: 60 },
    (_, index) => `Line ${index} with  two spaces, a\ttab and a_long_word_${'x'.repeat(index)} /run @ada   `,
  ).join('\n');

  test('are behind the same letters, also in a text that scrolls', async () => {
    for (const look of ['paper', 'transit']) {
      setLook(look, 'light');
      for (const width of [320, 700]) {
        await page.viewport(width, 700);
        const screen = await render(<Composer onSend={nothing} defaultValue={long} marks={words} />);
        const mirror = find('.nd-composer-mirror');
        // Each line breaks at the same place, or one of the two is higher.
        const height = area().offsetHeight;
        const natural = mirror.cloneNode(true);
        if (!(natural instanceof HTMLElement)) throw new Error('No copy');
        Object.assign(natural.style, { position: 'absolute', inlineSize: `${String(mirror.offsetWidth)}px` });
        find('.nd-composer-sheet').append(natural);
        expect(Math.abs(natural.offsetHeight - height)).toBeLessThanOrEqual(1);
        natural.remove();
        const last = [...document.querySelectorAll('.nd-composer-mark')].at(-1);
        const before = (last?.getBoundingClientRect().top ?? 0) - area().getBoundingClientRect().top;
        find('.nd-composer-field').scrollTop = 400;
        const after = (last?.getBoundingClientRect().top ?? 0) - area().getBoundingClientRect().top;
        expect(after).toBe(before);
        await screen.unmount();
      }
    }
  });

  test('a mark that does not fit the text changes nothing', async () => {
    await render(<Composer onSend={nothing} defaultValue="Hello you" marks={wrong} />);
    expect([...document.querySelectorAll('.nd-composer-mark')].map((mark) => mark.textContent)).toEqual([
      'Hel',
    ]);
    expect(find('.nd-composer-mirror').textContent).toBe('Hello you');
  });
});

function Question({ ask }: { ask: boolean }): ReactElement {
  const [answer, setAnswer] = useState('');
  return (
    <Composer
      onSend={nothing}
      defaultValue="My draft"
      ask={
        ask
          ? {
              id: 'version',
              field: false,
              question: (
                <label>
                  Which version?
                  <input value={answer} onChange={(event) => setAnswer(event.currentTarget.value)} />
                </label>
              ),
              yes: <Button type="submit">Answer</Button>,
            }
          : undefined
      }
    />
  );
}

describe('what works now', () => {
  const live: ComposerLive = {
    state: 'Thinking',
    text: 'Check the contrast of the colors',
    since: Date.now() - 18_000,
    onOpen: vi.fn(),
    openLabel: 'Show the steps',
    progress: {
      label: 'Todos',
      text: '1 of 3',
      states: [
        { value: 'done', label: 'done', tone: 'success' },
        { value: 'runs', label: 'running', tone: 'work' },
        { value: 'open', label: 'open', free: true },
      ],
      items: ['open', 'done', 'runs'],
      onOpen: vi.fn(),
    },
  };
  const counts = '3 agents, 1 failed';
  const Page = ({ width, ...props }: Partial<ComposerProps> & { width: number }): ReactElement => (
    <div
      ref={(element) => {
        if (element) element.style.inlineSize = `${String(width)}px`;
      }}
    >
      <Composer onSend={nothing} onFiles={nothing} live={live} {...(props as object)} />
    </div>
  );

  test('is the top edge of the field, with two buttons and one mark that moves', async () => {
    setLook('paper', 'light');
    await render(<Page width={700} />);
    const [head, card] = ['.nd-live', '.nd-composer'].map((part) => find(part).getBoundingClientRect());
    expect([head?.left, head?.top, head?.right].map((side) => Math.round(side ?? 0))).toEqual(
      [card?.left ?? 0, card?.top ?? 0, card?.right ?? 0].map(Math.round),
    );
    expect(find('.nd-live-row').getBoundingClientRect().height).toBe(36);
    expect(document.querySelectorAll('.nd-spinner')).toHaveLength(1);
    const steps = page.getByRole('button', {
      name: /^Thinking Check the contrast of the colors \d+s Show the steps$/,
    });
    await steps.click();
    expect(live.onOpen).toHaveBeenCalledOnce();
    await page.getByRole('button', { name: 'Todos: 1 of 3' }).click();
    expect(live.progress?.onOpen).toHaveBeenCalledOnce();
    expect(document.querySelector('.nd-live-counts')).toBeNull();
    // The words start where the draft starts.
    const start = (part: string): number => {
      const element = find(part);
      return element.getBoundingClientRect().left + parseFloat(getComputedStyle(element).paddingInlineStart);
    };
    expect(start('.nd-live-line')).toBeCloseTo(start('.nd-composer-text'), 0);
    await expectNoFaults();
  });

  test('the counts are a second line at each width, and a narrow field shows no part of the text', async () => {
    const screen = await render(<Page width={700} live={{ ...live, counts }} />);
    const [row, second] = ['.nd-live-row', '.nd-live-counts'].map((part) =>
      find(part).getBoundingClientRect(),
    );
    expect(second?.top).toBeCloseTo(row?.bottom ?? 0, 0);
    expect(find('.nd-live-text').getClientRects()).toHaveLength(1);
    await screen.rerender(<Page width={358} live={{ ...live, counts }} />);
    expect(find('.nd-live-text').getClientRects()).toHaveLength(0);
    await expect.element(page.getByText(counts)).toBeVisible();
    const { scrollWidth, clientWidth } = find('.nd-live');
    expect(scrollWidth).toBe(clientWidth);
  });

  test('a very narrow field covers no word, also with a long state', async () => {
    const long = { live: { ...live, state: 'Wartet auf eine Entscheidung', tone: 'attention' } } as const;
    const screen = await render(<Page width={390} {...long} />);
    for (const width of [390, 320]) {
      await screen.rerender(<Page width={width} {...long} />);
      const [arrow, far] = ['.nd-live-line > .nd-icon', '.nd-live-far'].map((part) =>
        find(part).getBoundingClientRect(),
      );
      expect(arrow?.right).toBeLessThanOrEqual(far?.left ?? 0);
    }
    expect(find('.nd-live-far > svg').getClientRects()).toHaveLength(0);
    await screen.rerender(<Page width={358} />);
    expect(find('.nd-live-far > svg').getBoundingClientRect().width).toBeLessThanOrEqual(72);
  });

  test('a long command is cut, and the time and the arrow stay', async () => {
    const command = 'go test ./internal/delivery/queue/... -run TestClaim -count 20 '.repeat(3);
    await render(
      <Page
        width={358}
        live={{ state: 'Running tests', text: command, code: true, since: 0, onOpen: nothing }}
      />,
    );
    const line = find('.nd-live-line').getBoundingClientRect();
    for (const part of ['.nd-live-text', '.nd-live-time', '.nd-live-line > .nd-icon']) {
      const box = find(part).getBoundingClientRect();
      expect(box.width, part).toBeGreaterThan(10);
      expect(box.right, part).toBeLessThanOrEqual(line.right - 12);
    }
  });

  test('what waits for the person has a still point in its color', async () => {
    setLook('paper', 'light');
    await render(<Page width={700} live={{ ...live, state: 'Needs an answer', tone: 'attention' }} />);
    expect(document.querySelectorAll('.nd-live .nd-spinner')).toHaveLength(0);
    expect(document.querySelectorAll('.nd-live .nd-dot[data-tone="attention"]')).toHaveLength(1);
    expect(getComputedStyle(find('.nd-live-state')).color).toBe('rgb(122, 52, 0)');
    await expectNoFaults();
  });

  test('gives its focus to the text when it goes away, and takes no focus that is elsewhere', async () => {
    const screen = await render(<Page width={700} />);
    const steps = page.getByRole('button', { name: /^Thinking/ });
    const text = page.getByRole('textbox');
    const without = (part: { progress?: undefined } | undefined): Promise<void> =>
      screen.rerender(<Page width={700} live={part && { ...live, ...part }} />);
    await steps.click();
    await expect.element(steps).toHaveFocus();
    await without(undefined);
    await expect.element(text).toHaveFocus();
    // Only the bar goes away.
    await without({});
    await page.getByRole('button', { name: 'Todos: 1 of 3' }).click();
    await without({ progress: undefined });
    await expect.element(text).toHaveFocus();
    await without({});
    const send = page.getByRole('button', { name: 'Add files' });
    send.element().focus();
    await without(undefined);
    await expect.element(send).toHaveFocus();
  });

  test('without a press, it has no button, and a letter in the draft does not draw it again', async () => {
    const reads = vi.fn(() => 'Working');
    const own = Object.defineProperty({ progress: { ...live.progress, onOpen: undefined } }, 'state', {
      get: reads,
      enumerable: true,
    });
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- it counts the drawings
    await render(<Page width={700} live={own as unknown as ComposerLive} />);
    await expect.element(page.getByText('Working')).toBeVisible();
    expect(document.querySelectorAll('.nd-live button')).toHaveLength(0);
    await expect
      .element(page.getByRole('img', { name: 'Todos: 1 done, 1 running, 1 open' }))
      .toBeInTheDocument();
    const before = reads.mock.calls.length;
    await page.getByRole('textbox').fill('abc');
    expect(reads.mock.calls.length).toBe(before);
  });

  test('its name has the time, and does not change while it has the focus', async () => {
    const since = Date.now() - 5000;
    await render(<Page width={700} live={{ state: 'Working', text: 'A test', since, onOpen: nothing }} />);
    const line = page.getByRole('button', { name: /^Working A test \d+s$/ });
    line.element().focus();
    await expect.element(line).toHaveAttribute('aria-label', expect.stringMatching(/^Working A test \d+s$/));
    const name = line.element().getAttribute('aria-label');
    const time = find('.nd-live-time');
    const before = time.textContent;
    await expect.poll(() => time.textContent, { timeout: 3000 }).not.toBe(before);
    expect(line.element().getAttribute('aria-label')).toBe(name);
    area().focus();
    await expect.element(line).not.toHaveAttribute('aria-label');
  });

  test('the line says if what it shows at a different place is open', async () => {
    const work = { state: 'Working', openLabel: 'Show the steps', onOpen: () => undefined };
    const screen = await render(<Composer onSend={() => undefined} live={work} />);
    const line = page.getByRole('button', { name: /^Working/ });
    await expect.element(line).toHaveAccessibleName('Working Show the steps');
    const arrow = (): string | undefined =>
      line.element().querySelector<SVGElement>('[data-icon]')?.dataset['icon'];
    await expect.element(line).not.toHaveAttribute('aria-expanded');
    const closed = arrow();
    await screen.rerender(<Composer onSend={() => undefined} live={{ ...work, open: false }} />);
    await expect.element(line).toHaveAttribute('aria-expanded', 'false');
    expect(arrow()).toBe(closed);
    await screen.rerender(<Composer onSend={() => undefined} live={{ ...work, open: true }} />);
    await expect.element(line).toHaveAttribute('aria-expanded', 'true');
    await expect.element(line).toHaveAccessibleName('Working');
    expect(closed).toBeTruthy();
    expect(arrow()).not.toBe(closed);
  });
});

const rowsOf = (count: number): ReactElement => (
  <StepList
    scale={{ length: count * 1000 }}
    head={{ text: `${String(count)} steps`, failed: '2 failed', from: '14:01', to: 'now', total: '11m' }}
  >
    {Array.from({ length: count }, (_, at) => (
      <Step key={at} title={`Step ${String(at)}`} at={at * 1000} took={1000} detail="One line of output" />
    ))}
  </StepList>
);

const steps = (): HTMLElement => find('.nd-live-detail');

const topOf = (row: number): number => {
  const top = document.querySelectorAll('.nd-live-detail .nd-work')[row]?.getBoundingClientRect().top;
  return top ?? Number.NaN;
};

const Working = ({
  count = 40,
  above,
  ...live
}: { count?: number; above?: ReactNode } & Partial<ComposerLive>): ReactElement => (
  <div
    ref={(element) => {
      // At the lower end of the window, as in a conversation.
      element?.style.setProperty('position', 'fixed');
      element?.style.setProperty('inset', 'auto 20px 0');
    }}
  >
    <Composer
      onSend={nothing}
      above={above}
      live={{
        state: 'Working',
        detail: () => rowsOf(count),
        ...(live as object),
      }}
    />
  </div>
);
const toGo = (): number => steps().scrollHeight - steps().scrollTop - steps().clientHeight;

/** The complete detail of the open step is in the area. */
const seen = (): boolean => {
  const detail = find('.nd-work-detail').getBoundingClientRect();
  const box = steps().getBoundingClientRect();
  return detail.top >= box.top && detail.bottom <= box.bottom + 0.5;
};

describe('the area above what works now', () => {
  const arrow = page.getByRole('button', { name: 'Working Steps', exact: true });

  beforeEach(async () => {
    setLook('paper', 'light');
    await page.viewport(800, 600);
  });

  test('opens on the same sheet, starts at its end, and does not move the line', async () => {
    const change = vi.fn<(open: boolean) => void>();
    await render(<Working onOpenChange={change} />);
    expect(document.querySelector('.nd-live-detail')).toBeNull();
    await expect.element(arrow).toHaveAttribute('aria-expanded', 'false');
    const line = find('.nd-live-row').getBoundingClientRect();
    await arrow.click();
    expect(change).toHaveBeenLastCalledWith(true);
    await expect.element(arrow).toHaveAttribute('aria-expanded', 'true');
    expect(arrow.element().getAttribute('aria-controls')).toBe(steps().id);
    expect(find('.nd-live-row').getBoundingClientRect()).toEqual(line);
    const [box, card] = [steps(), find('.nd-composer')].map((part) => part.getBoundingClientRect());
    expect(box?.bottom).toBeCloseTo(line.top, 0);
    for (const side of ['top', 'left', 'right'] as const)
      expect(box?.[side], side).toBeCloseTo(card?.[side] ?? 0, 0);
    // 55 % of the window is 330 px. The area has full rows only: the head, nine rows, and the space below them.
    expect(box?.height).toBeCloseTo(45 + 9 * 30, 0);
    expect(toGo()).toBeLessThan(2);
    // The keyboard can scroll it.
    await expect.poll(() => steps().tabIndex).toBe(0);
    await expectNoFaults();
    setLook('transit', 'dark');
    await expectNoFaults();
    await arrow.click();
    expect(document.querySelector('.nd-live-detail')).toBeNull();
  });

  test('stays at its end, and a person who reads above keeps the place', async () => {
    const screen = await render(<Working defaultOpen />);
    await screen.rerender(<Working defaultOpen count={45} />);
    await expect.poll(toGo).toBeLessThan(2);
    expect(document.querySelectorAll('.nd-live-detail .nd-work')).toHaveLength(45);
    await userEvent.wheel(steps(), { delta: { y: -300 } });
    await expect.poll(toGo).toBeGreaterThan(200);
    // A smooth scroll of the browser comes to its end.
    let last = Number.NaN;
    let rests = 0;
    await expect
      .poll(
        () => {
          rests = last === steps().scrollTop ? rests + 1 : 0;
          last = steps().scrollTop;
          return rests;
        },
        { interval: 60 },
      )
      .toBeGreaterThan(4);
    const before = topOf(30);
    await screen.rerender(<Working defaultOpen count={55} />);
    await wait(100);
    expect(topOf(30)).toBeCloseTo(before, 0);
    // At the end again, it follows again.
    steps().scrollTo({ top: steps().scrollHeight, behavior: 'instant' });
    await expect.poll(toGo).toBeLessThan(2);
    await wait(100);
    await screen.rerender(<Working defaultOpen count={60} />);
    await expect.poll(() => document.querySelectorAll('.nd-live-detail .nd-work').length).toBe(60);
    await expect.poll(toGo).toBeLessThan(2);
  });

  test.each(['mouse', 'key'])('the last step that a person opens comes into view, with a %s', async (way) => {
    await render(<Working defaultOpen />);
    await expect.poll(toGo).toBeLessThan(2);
    const line = find('.nd-live-row').getBoundingClientRect();
    const last = page.getByRole('button', { name: /^Step 39/ });
    if (way === 'mouse') await last.click();
    else {
      last.element().focus();
      await userEvent.keyboard('{Enter}');
    }
    await expect.poll(seen).toBe(true);
    // Only the area scrolls.
    expect(find('.nd-live-row').getBoundingClientRect()).toEqual(line);
    expect(window.scrollY).toBe(0);
  });

  test('a step with its content in view keeps its place, and a high one shows its start', async () => {
    const many = Array.from({ length: 40 }, (_, at) => `Inner ${String(at)}`);
    const list = (extra: boolean): ReactElement => (
      <StepList scale={{ length: 1000 }} head={{ text: '20 steps', total: '1s' }}>
        {Array.from({ length: 20 }, (_, at) => (
          <Step
            key={at}
            title={`Step ${String(at)}`}
            {...(at === 12
              ? { steps: many.map((line) => <Step key={line} title={line} />) }
              : { detail: 'One line' })}
          />
        ))}
        {extra ? <Step title="One more" /> : null}
      </StepList>
    );
    const screen = await render(<Working defaultOpen detail={list(false)} />);
    await expect.poll(toGo).toBeLessThan(2);
    const before = topOf(14);
    await page.getByRole('button', { name: /^Step 14/ }).click();
    await wait(100);
    expect(seen()).toBe(true);
    expect(topOf(14)).toBeCloseTo(before, 0);
    // The group is higher than the area, so its first line stands below the head of the list.
    await page.getByRole('button', { name: /^Step 12/ }).click();
    await expect
      .poll(() => Math.abs(topOf(12) - find('.nd-lane-head').getBoundingClientRect().bottom))
      .toBeLessThan(2);
    // What nobody opened moves nothing.
    await wait(300);
    const place = steps().scrollTop;
    await screen.rerender(<Working defaultOpen detail={list(true)} />);
    await wait(100);
    expect(steps().scrollTop).toBe(place);
  });

  test('the head of the list stays at the upper edge, with a ground', async () => {
    await render(<Working defaultOpen />);
    await expect.poll(toGo).toBeLessThan(2);
    const head = find('.nd-lane-head');
    const [box, place] = [steps(), head].map((part) => part.getBoundingClientRect());
    expect(place?.top).toBeCloseTo(box?.top ?? 0, 0);
    expect(place?.left).toBeCloseTo(box?.left ?? 0, 0);
    expect(getComputedStyle(head).backgroundColor).toBe(getComputedStyle(steps()).backgroundColor);
    // A row lies behind it.
    expect(document.elementFromPoint((place?.left ?? 0) + 60, (place?.top ?? 0) + 10)?.closest('li')).toBe(
      head,
    );
    expect(head.textContent).toMatch(/^40 steps, 2 failed /);
    // A step that gets the focus does not stop behind it.
    page
      .getByRole('button', { name: /^Step 5\b/ })
      .element()
      .focus();
    await expect.poll(() => topOf(5)).toBeGreaterThanOrEqual((place?.bottom ?? 0) - 0.5);
  });

  test('has a short name of its own', async () => {
    const screen = await render(<Working defaultOpen />);
    await expect.element(page.getByRole('group', { name: 'Steps', exact: true })).toBeVisible();
    await screen.rerender(<Working defaultOpen detailLabel="Steps of the turn" />);
    await expect.element(page.getByRole('group', { name: 'Steps of the turn' })).toBeVisible();
    // The line says what it opens, open and closed, and with the focus on it.
    const line = page.getByRole('button', { name: 'Working Steps of the turn', exact: true });
    await expect.element(line).toHaveAttribute('aria-expanded', 'true');
    await line.click();
    await expect.element(line).toHaveAttribute('aria-expanded', 'false');
    line.element().focus();
    await expect.element(line).toHaveFocus();
  });

  test.runIf(server.browser === 'chromium')('takes more of the window on a phone', async () => {
    await page.viewport(390, 844);
    await finger(true);
    try {
      const screen = await render(<Working defaultOpen />);
      // 60 % of the window is 506 px, and each row has the height of a finger.
      expect(steps().offsetHeight).toBeCloseTo(45 + 10 * 44, 0);
      const high = Array.from({ length: 40 }, (_, at) => <p key={at}>A message that waits</p>);
      await screen.rerender(<Working defaultOpen above={high} />);
      expect(steps().offsetHeight).toBeCloseTo(45 + 10 * 44, 0);
      expect(find('.nd-composer').getBoundingClientRect().top).toBeGreaterThan(0);
      // The keyboard is open.
      find('.nd-composer').style.setProperty('--nd-composer-view', '500px');
      expect(find('.nd-composer').offsetHeight).toBeLessThan(500);
    } finally {
      await finger(false);
    }
  });

  test('Escape closes only the area, and the focus goes back to the arrow', async () => {
    const outer = vi.fn<(key: string) => void>();
    const listen = ({ key }: KeyboardEvent): void => outer(key);
    document.addEventListener('keydown', listen);
    await render(<Working defaultOpen />);
    const step = page.getByRole('button', { name: /^Step 39/ });
    step.element().focus();
    await userEvent.keyboard('{Escape}');
    expect(document.querySelector('.nd-live-detail')).toBeNull();
    await expect.element(arrow).toHaveFocus();
    expect(outer).not.toHaveBeenCalledWith('Escape');
    document.removeEventListener('keydown', listen);
  });

  test('the application can hold it, and a part that goes away gives its focus on', async () => {
    const change = vi.fn<(open: boolean) => void>();
    const screen = await render(<Working open onOpenChange={change} />);
    page
      .getByRole('button', { name: /^Step 39/ })
      .element()
      .focus();
    await userEvent.keyboard('{Escape}');
    expect(change).toHaveBeenCalledExactlyOnceWith(false);
    expect(document.querySelector('.nd-live-detail')).not.toBeNull();
    page
      .getByRole('button', { name: /^Step 39/ })
      .element()
      .focus();
    await screen.rerender(<Working open={false} onOpenChange={change} />);
    await expect.element(arrow).toHaveFocus();
  });
});

describe('above the text', () => {
  test('a high part scrolls, and the text keeps its place', async () => {
    await page.viewport(600, 600);
    await render(
      <Composer
        onSend={nothing}
        above={Array.from({ length: 40 }, (_, index) => (
          <Text key={index}>A quoted line</Text>
        ))}
      />,
    );
    const above = find('.nd-composer-above');
    expect(above.offsetHeight).toBe(180);
    await expect.poll(() => above.tabIndex).toBe(0);
    await expectNoFaults();
  });

  test('a question can take the place of the field, and the draft stays', async () => {
    const send = vi.fn<Send>();
    const screen = await render(<Question ask />);
    await expect.element(field).not.toBeInTheDocument();
    await expect.element(button('Send')).not.toBeInTheDocument();
    await canAnswer();
    await button('Answer').click();
    await screen.rerender(<Question ask={false} />);
    await expect.element(field).toHaveValue('My draft');
    // A press on yes or its keys in the question send no draft that nobody sees.
    const yes = <Button type="submit">Answer</Button>;
    const version = <input aria-label="Version" />;
    await screen.rerender(
      <Composer
        onSend={send}
        defaultValue="My draft"
        ask={{ id: 'version', question: version, field: false, yes }}
      />,
    );
    await canAnswer();
    await userEvent.type(page.getByRole('textbox', { name: 'Version' }), '2{Control>}{Enter}{/Control}');
    expect(send).toHaveBeenLastCalledWith('');
    await button('Answer').click();
    expect(send).toHaveBeenCalledTimes(2);
    await screen.rerender(<Composer onSend={send} />);
    await expect.element(field).toHaveValue('My draft');
  });
});

const Nothing = (): null => null;

describe('the line of the application', () => {
  test('takes the place of all buttons, and the composer still sends and says why', async () => {
    const send = vi.fn<Send>();
    const bar = <Button type="submit">Run it</Button>;
    const screen = await render(<Composer onSend={send} bar={bar} onFiles={nothing} />);
    await expect.element(button('Send')).not.toBeInTheDocument();
    await expect.element(button('Add files')).not.toBeInTheDocument();
    await userEvent.type(field, 'One');
    await button('Run it').click();
    expect(send).toHaveBeenLastCalledWith('One');
    await userEvent.type(field, 'Two{Enter}');
    expect(send).toHaveBeenLastCalledWith('Two');
    const height = find('.nd-composer-own').offsetHeight;
    expect(height).toBe(document.querySelector<HTMLElement>('.nd-composer-own button')?.offsetHeight);
    await screen.rerender(<Composer onSend={send} bar={bar} canSend={false} reason="No connection" />);
    await userEvent.type(field, 'Three{Enter}');
    await expect.element(page.getByText('No connection')).toBeVisible();
    expect(send).toHaveBeenCalledTimes(2);
    await expectNoFaults();
  });

  test.each(['paper', 'transit'])('the field and its button are one line of 44 px: %s', async (look) => {
    setLook(look, 'light');
    await page.viewport(600, 600);
    const screen = await render(<Composer onSend={nothing} inline />);
    const height = matchMedia('(pointer: coarse)').matches ? 56 : 44;
    for (const width of [600, 260]) {
      await page.viewport(width, 600);
      expect(find('.nd-composer').offsetHeight).toBe(height);
      expect(middle(placeOf('bar'))).toBeCloseTo(middle(placeOf('field')), 0);
      expect(placeOf('field').right).toBeLessThanOrEqual(placeOf('bar').left);
    }
    await userEvent.type(field, 'One{Shift>}{Enter}{Enter}{/Shift}two');
    expect(placeOf('field').height).toBeGreaterThan(60);
    expect(placeOf('bar').bottom).toBeCloseTo(placeOf('field').bottom, 0);
    await expectNoFaults();
    // What is above the text has lines of its own.
    const live: ComposerLive = { state: 'Working', since: 0 };
    await screen.rerender(
      <Composer onSend={nothing} inline live={live} above={<Text>A quoted line</Text>} />,
    );
    const [head, card] = ['.nd-live', '.nd-composer'].map((part) => find(part).getBoundingClientRect());
    for (const side of ['top', 'left', 'right'] as const)
      expect(head?.[side], side).toBeCloseTo(card?.[side] ?? 0, 0);
    expect(placeOf('above').top).toBeGreaterThanOrEqual(head?.bottom ?? 0);
    expect(placeOf('field').top).toBeGreaterThanOrEqual(placeOf('above').bottom);
  });

  test('starts with a number of lines, and grows with the text', async () => {
    const screen = await render(<Composer onSend={nothing} />);
    const line = Number.parseFloat(getComputedStyle(area()).lineHeight);
    const usual = placeOf('field').height;
    for (const rows of [1, 2, 3, 4] as const) {
      await screen.rerender(<Composer onSend={nothing} rows={rows} />);
      const more = placeOf('field').height - usual;
      expect(Math.abs(more - (rows - 2) * line), String(rows)).toBeLessThan(2);
      // The complete field takes the press.
      expect(area().offsetHeight).toBe(find('.nd-composer-sheet').offsetHeight);
    }
    await userEvent.type(field, `1${'{Shift>}{Enter}{/Shift}2'.repeat(5)}`);
    expect(Math.abs(placeOf('field').height - usual - 4 * line)).toBeLessThan(2);
  });

  test('raised keeps its surface with the focus, and an empty part above takes no room', async () => {
    // In light Paper, the two surfaces have the same color.
    setLook('paper', 'dark');
    const screen = await render(<Composer onSend={nothing} raised />);
    const surface = (): string => getComputedStyle(find('.nd-composer')).backgroundColor;
    const height = find('.nd-composer').offsetHeight;
    const before = surface();
    expect(calm()).toBe(false);
    await field.click();
    expect(surface()).toBe(before);
    expect(calm()).toBe(true);
    await screen.rerender(<Composer onSend={nothing} raised above={<Nothing />} attachments={<Nothing />} />);
    expect(find('.nd-composer').offsetHeight).toBe(height);
    await screen.rerender(<Composer onSend={nothing} raised above="A quoted line" />);
    expect(find('.nd-composer').offsetHeight).toBeGreaterThan(height + 10);
  });

  test('the strong line shows only after a key, and a press gives a calm ring', async () => {
    await render(<Raised />);
    const open = button('Open');
    const search = page.getByRole('textbox', { name: 'Search' });
    expect(edge()).toBe('');
    // A press on a button that gives the focus
    await open.click();
    await expect.element(field).toHaveFocus();
    expect(calm()).toBe(true);
    // The Tab key, and back with it
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(edge()).toBe('');
    await userEvent.keyboard('{Tab}');
    await expect.element(field).toHaveFocus();
    expect(edge()).toBe('2px');
    await userEvent.keyboard('A text');
    expect(edge()).toBe('2px');
    await userEvent.click(field);
    expect(calm()).toBe(true);
    // A key that opens the field
    open.element().focus();
    await userEvent.keyboard('/');
    await expect.element(field).toHaveFocus();
    expect(edge()).toBe('2px');
    // A letter in a text is no way through the page.
    search.element().focus();
    await userEvent.keyboard('x');
    await expect.element(field).toHaveFocus();
    expect(calm()).toBe(true);
    // The application, a long time after a key
    open.element().focus();
    await userEvent.keyboard('{Shift>}{/Shift}{ArrowDown}');
    await new Promise((resolve) => setTimeout(resolve, 1100));
    area().focus();
    expect(calm()).toBe(true);
    await expectNoFaults(find('.nd-composer'));
  });
});

describe('a question', () => {
  const answers = {
    no: <Button>Deny</Button>,
    wider: <Button>Allow in this session</Button>,
    yes: (
      <Button type="submit" variant="primary">
        Allow once
      </Button>
    ),
  };
  const permission = {
    id: 'build',
    question: <Text>rm -f build</Text>,
    note: 'In this session: every cat, chmod, cp, grep, mkdir, printf, rm or sed command',
    ...answers,
  };
  const waits: ComposerLive = {
    state: 'Permission',
    text: 'Run a shell command',
    time: '3m',
    tone: 'attention',
  };
  const more = (
    <IconButton label="More">
      <SearchIcon />
    </IconButton>
  );
  const Asks = (props: Partial<ComposerProps>): ReactElement => (
    <Composer
      onSend={nothing}
      running
      onStop={nothing}
      live={waits}
      start={more}
      ask={permission}
      {...(props as object)}
    />
  );

  beforeEach(async () => {
    setLook('paper', 'light');
    await page.viewport(900, 600);
  });

  test('has its answers at the end and Stop at the start, in one line', async () => {
    const screen = await render(<Asks />);
    await expect.element(button('Send')).not.toBeInTheDocument();
    const names = ['More', 'Stop', 'Deny', 'Allow in this session', 'Allow once'];
    const places = names.map(spot);
    for (const [index, place] of places.entries()) {
      expect(place.height).toBe(32);
      expect(place.top).toBeCloseTo(places[0]?.top ?? 0, 0);
      if (index > 0) expect(place.left, names[index]).toBeGreaterThan(places[index - 1]?.right ?? 0);
    }
    expect(spot('Allow in this session').left - spot('Deny').right).toBeCloseTo(24, 0);
    // The words belong to the button that they are about.
    await expect.element(page.getByRole('group', { name: /^In this session: every cat/ })).toBeVisible();
    const yes = spot('Allow once');
    // No and yes have the same place without the wider yes.
    await screen.rerender(<Asks ask={{ ...permission, wider: undefined, note: undefined }} />);
    expect(spot('Allow once')).toEqual(yes);
    await expectNoFaults();
    setLook('transit', 'dark');
    await expectNoFaults();
  });

  test.each(['ltr', 'rtl'])(
    'its quiet words stand beside the tools, or where the text starts, %s',
    async (dir) => {
      document.documentElement.dir = dir;
      onTestFinished(() => document.documentElement.removeAttribute('dir'));
      const screen = await render(<Asks />);
      const range = document.createRange();
      const start = (): number => {
        range.selectNodeContents(find('.nd-composer-note'));
        const box = range.getBoundingClientRect();
        return dir === 'ltr' ? box.left : box.right;
      };
      const stop = spot('Stop');
      expect(Math.abs(start() - (dir === 'ltr' ? stop.right : stop.left))).toBeCloseTo(16, 0);
      await screen.rerender(<Asks start={undefined} running={false} />);
      const text = placeOf('field');
      expect(Math.abs(start() - (dir === 'ltr' ? text.left : text.right))).toBeCloseTo(8, 0);
    },
  );

  test('its text scrolls in itself, in 45 % of the window', async () => {
    const question = Array.from({ length: 60 }, (_, line) => <p key={line}>A line of the command</p>);
    const screen = await render(<Asks ask={{ ...permission, question }} />);
    expect(placeOf('above').height).toBeCloseTo(270, 0);
    await expect.poll(() => find('.nd-composer-above').tabIndex).toBe(0);
    for (const width of [900, 390]) {
      for (const height of [844, 420]) {
        await page.viewport(width, height);
        expect(find('.nd-composer').offsetHeight, `${String(width)} ${String(height)}`).toBeLessThan(height);
      }
    }
    // The person can also look at the steps.
    await page.viewport(900, 600);
    await screen.rerender(
      <Asks
        ask={{ ...permission, question }}
        live={{ state: 'Permission', tone: 'attention', detail: question, defaultOpen: true }}
      />,
    );
    expect(find('.nd-composer').offsetHeight).toBeLessThan(600);
  });

  test.each(['ltr', 'rtl'])('on a phone, the wider yes has a line with its words, %s', async (dir) => {
    document.documentElement.dir = dir;
    onTestFinished(() => document.documentElement.removeAttribute('dir'));
    await page.viewport(390, 844);
    await render(<Asks />);
    const [no, wider, yes] = ['Deny', 'Allow in this session', 'Allow once'].map(spot);
    if (!no || !wider || !yes) throw new Error('No button');
    expect(no.height).toBe(44);
    expect(yes.height).toBe(44);
    expect(no.width).toBeCloseTo(yes.width, 0);
    expect(no.top).toBeCloseTo(yes.top, 0);
    expect(wider.width).toBeCloseTo(no.width * 2 + 8, 0);
    expect(wider.bottom).toBeLessThanOrEqual(no.top - 7);
    // All words are in the button, and a press on them is a press on it.
    const note = placeOf('note');
    expect(note.bottom).toBeLessThanOrEqual(wider.bottom + 0.5);
    expect(note.top).toBeGreaterThan(wider.top + 20);
    expect(find('.nd-composer-note').scrollWidth).toBeLessThanOrEqual(find('.nd-composer-note').clientWidth);
    const hit = document.elementFromPoint(note.left + note.width / 2, note.bottom - 10);
    expect(hit?.closest('button')?.textContent).toBe('Allow in this session');
    // The tools are at the end of the text.
    expect(spot('Stop').bottom).toBeLessThanOrEqual(wider.top);
    expect(spot('Stop').bottom).toBeCloseTo(placeOf('field').bottom, -1);
    if (dir === 'ltr') expect(placeOf('field').right).toBeLessThanOrEqual(spot('More').left);
    else expect(placeOf('field').left).toBeGreaterThanOrEqual(spot('More').right);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(390);
    await expectNoFaults();
  });

  test('on a phone, no and yes are in one line below the words', async () => {
    await page.viewport(390, 844);
    const ask = { ...permission, wider: undefined, field: false, note: '2 of 12 chosen' };
    await render(<Asks ask={ask} />);
    expect(spot('Deny').height).toBe(44);
    expect(spot('Deny').top).toBeCloseTo(spot('Allow once').top, 0);
    expect(spot('More').left).toBeLessThan(spot('Deny').left);
    expect(placeOf('note').bottom).toBeLessThanOrEqual(spot('Deny').top);
  });

  test('gives its focus to the text after the answer, and a text can go out while it waits', async () => {
    const send = vi.fn<Send>();
    const screen = await render(<Asks onSend={send} />);
    await canAnswer();
    // Nothing is written.
    await field.click();
    await userEvent.keyboard('{Enter}');
    expect(send).not.toHaveBeenCalled();
    await userEvent.keyboard('Only the first one{Enter}');
    expect(send).toHaveBeenLastCalledWith('Only the first one');
    await button('Allow once').click();
    expect(send).toHaveBeenLastCalledWith('');
    button('Deny').element().focus();
    await screen.rerender(<Asks ask={undefined} />);
    await expect.element(field).toHaveFocus();
  });

  test.each([
    ['attention', 1],
    ['danger', 1],
    ['neutral', 0],
  ] as const)('the line has the tone %s, its time stands still, and nothing moves', async (tone, points) => {
    await render(<Asks live={{ ...waits, tone }} />);
    expect(document.querySelectorAll('.nd-spinner')).toHaveLength(0);
    expect(document.querySelectorAll('.nd-live .nd-dot')).toHaveLength(points);
    expect(find('.nd-live-time').textContent).toBe('3m');
    await expectNoFaults();
    setLook('transit', 'dark');
    await expectNoFaults();
  });
});

describe('files', () => {
  test('a note is over the field while a file is over it', async () => {
    const files = vi.fn<(files: File[]) => void>();
    await render(<Composer onSend={nothing} onFiles={files} />);
    area().dispatchEvent(withFiles('dragover'));
    await expect.element(page.getByText('Drop the files here')).toBeVisible();
    // Safari does not say where the pointer goes when the note comes below it.
    area().dispatchEvent(new DragEvent('dragleave', { bubbles: true }));
    await frame();
    const note = find('.nd-composer-drop');
    note.dispatchEvent(new DragEvent('dragleave', { bubbles: true }));
    await expect.element(page.getByText('Drop the files here')).not.toBeInTheDocument();
    area().dispatchEvent(withFiles('dragover'));
    await expect.element(page.getByText('Drop the files here')).toBeVisible();
    find('.nd-composer-drop').dispatchEvent(withFiles('drop'));
    await expect.element(page.getByText('Drop the files here')).not.toBeInTheDocument();
    expect(files).toHaveBeenCalledOnce();
  });

  test('without files, the composer says why', async () => {
    const files = vi.fn<(files: File[]) => void>();
    await render(<Composer onSend={nothing} onFiles={files} filesOff="This model reads only text." />);
    await expect.element(button('Add files')).toHaveAttribute('aria-disabled', 'true');
    const over = withFiles('dragover');
    area().dispatchEvent(over);
    // The browser must not leave the page for the file.
    expect(over.defaultPrevented).toBe(true);
    await expect.element(page.getByText('This model reads only text.')).toBeVisible();
    find('.nd-composer-drop').dispatchEvent(withFiles('drop'));
    await expect.poll(() => document.querySelector('.nd-composer-drop')).toBeNull();
    area().dispatchEvent(withFiles('paste'));
    await expect.poll(() => find('.nd-composer-why').textContent).toBe('This model reads only text.');
    expect(files).not.toHaveBeenCalled();
  });

  test('a paste with a text and a picture keeps the text', async () => {
    const files = vi.fn<(files: File[]) => void>();
    await render(<Composer onSend={nothing} onFiles={files} />);
    const both = withFiles('paste', 'words');
    area().dispatchEvent(both);
    expect(both.defaultPrevented).toBe(false);
    expect(files).toHaveBeenCalledOnce();
  });
});

const tools = ['Search the web', 'Think longer', 'Make a picture'].map((name) => ({
  id: name,
  button: <Button variant="quiet">{name}</Button>,
  item: <MenuItem>{name}</MenuItem>,
}));

function Bar(): ReactElement {
  return (
    <Composer
      onSend={nothing}
      onFiles={nothing}
      running
      sendWhileRunning
      onStop={nothing}
      start={
        <Button variant="quiet">
          <Text as="span" lines={1}>
            A model with a long name
          </Text>
        </Button>
      }
      tools={tools}
      end={
        <IconButton label="Speak">
          <SearchIcon />
        </IconButton>
      }
    />
  );
}

const shown = (): string[] =>
  [...document.querySelectorAll('.nd-composer-tool:not([data-out])')].map((tool) => tool.textContent);

describe('the line below the text', () => {
  test.each(['paper', 'transit'])('never wraps, and the last tools go into a menu: %s', async (look) => {
    setLook(look, 'light');
    await page.viewport(900, 500);
    await render(<Bar />);
    await frame();
    const bar = find('.nd-composer-bar');
    const { offsetHeight } = bar;
    expect(shown()).toEqual(['Search the web', 'Think longer', 'Make a picture']);
    await expect.element(button('More tools')).not.toBeInTheDocument();
    for (const width of [520, 420, 390, 320]) {
      await page.viewport(width, 500);
      await frame();
      await frame();
      expect(bar.offsetHeight).toBe(offsetHeight);
      expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
      const { right } = find('.nd-composer').getBoundingClientRect();
      expect(button('Send').element().getBoundingClientRect().right).toBeLessThanOrEqual(right);
    }
    const inLine = shown();
    expect(inLine.length).toBeLessThan(3);
    await button('More tools').click();
    // The menu opens a moment later in WebKit.
    await expect
      .poll(() => [
        ...inLine,
        ...[...document.querySelectorAll('[role="menuitem"]')].map((item) => item.textContent),
      ])
      .toEqual(['Search the web', 'Think longer', 'Make a picture']);
    await userEvent.keyboard('{Escape}');
    await page.viewport(900, 500);
    await expect.poll(shown).toEqual(['Search the web', 'Think longer', 'Make a picture']);
  });
});

test('the list of suggestions stays at the word while the text scrolls', async () => {
  await page.viewport(700, 700);
  await render(
    <div className="low">
      <Suggestions triggers={[{ char: '@', label: 'People', options: people }]}>
        <Composer onSend={nothing} defaultValue={'One\n'.repeat(60)} />
      </Suggestions>
    </div>,
  );
  await userEvent.click(field);
  area().setSelectionRange(area().value.length, area().value.length);
  await userEvent.keyboard('Ask @');
  const list = page.getByRole('listbox', { name: 'People' });
  await expect.element(list).toBeVisible();
  const bottom = (): number => find('.nd-choices-popup').getBoundingClientRect().bottom;
  // Firefox shows the cursor in several small steps.
  const box = find('.nd-composer-field');
  const settled = async (): Promise<boolean> => {
    const top = box.scrollTop;
    await frame();
    await frame();
    return box.scrollTop === top && top > 40;
  };
  await expect.poll(settled).toBe(true);
  await frame();
  const before = bottom();
  box.scrollTop -= 40;
  await expect.poll(() => Math.round(bottom() - before)).toBe(40);
  // The user can take it back.
  await userEvent.keyboard('{Enter}');
  await expect.poll(() => area().value.endsWith('Ask @ada ')).toBe(true);
});

// `VITE_SHOTS=1` writes pictures of the page, to look at them.
test.runIf(import.meta.env['VITE_SHOTS'])(
  'pictures',
  async () => {
    const ways = [
      { label: 'Put it in the queue', onSend: nothing },
      { label: 'Send it later', onSend: nothing },
    ];
    const all = (
      <div className="shots">
        <Composer onSend={nothing} onFiles={nothing} placeholder="Ask a question" />
        <Composer onSend={nothing} onFiles={nothing} ghostText="Run the tests again and write a report." />
        <Composer
          onSend={nothing}
          onFiles={nothing}
          running
          onStop={nothing}
          sendWhileRunning
          sendOptions={ways}
          marks={words}
          defaultValue="Ask @ada to do /runs for the last night, and then /release it."
          tools={tools}
          start={
            <Button variant="quiet">
              <Text as="span" lines={1}>
                A model with a long name
              </Text>
            </Button>
          }
          attachments={
            <>
              <FileCard variant="line" name="run-1482.log" size={18_204} onRemove={nothing} />
              <FileCard variant="line" name="trace.zip" size={4_812_330} progress={0.4} onRemove={nothing} />
            </>
          }
        />
        <Composer
          onSend={nothing}
          ask={{
            id: 'version',
            question: (
              <Text>
                Which version do you want to release? The last one is 2.4, and two changes are open.
              </Text>
            ),
            field: false,
            yes: <Button type="submit">Answer</Button>,
          }}
        />
        <Composer
          id="off"
          onSend={nothing}
          onFiles={nothing}
          canSend={false}
          reason="A file still loads. Wait a moment."
          defaultValue="Hello"
        />
        <Composer id="drop" onSend={nothing} onFiles={nothing} defaultValue="Hello" />
        <Composer id="none" onSend={nothing} onFiles={nothing} filesOff="This model reads only text." />
      </div>
    );
    for (const [look, scheme] of [
      ['paper', 'light'],
      ['transit', 'dark'],
      ['paper', 'dark'],
      ['transit', 'light'],
    ] as const) {
      setLook(look, scheme);
      for (const width of [800, 390]) {
        await page.viewport(width, 1250);
        const screen = await render(all);
        await document.fonts.ready;
        find('#off textarea').focus();
        await userEvent.keyboard('{Enter}');
        for (const id of ['drop', 'none']) find(`#${id} textarea`).dispatchEvent(withFiles('dragover'));
        await frame();
        await page.screenshot({ path: `__screenshots__/composer-${look}-${scheme}-${String(width)}.png` });
        await screen.unmount();
      }
      await page.viewport(800, 480);
      const screen = await render(
        <div className="low">
          <Suggestions triggers={[{ char: '/', label: 'Commands', options: commands }]}>
            <Composer onSend={nothing} sendOptions={ways} />
          </Suggestions>
        </div>,
      );
      await userEvent.type(field, 'Start /r');
      await frame();
      await page.screenshot({ path: `__screenshots__/composer-${look}-${scheme}-list.png` });
      await userEvent.keyboard('{Escape}');
      await button('More ways to send').click();
      await frame();
      await page.screenshot({ path: `__screenshots__/composer-${look}-${scheme}-menu.png` });
      await screen.unmount();
    }
  },
  60_000,
);

const type = (part: string): string => {
  const { fontSize, lineHeight, fontFamily, letterSpacing } = getComputedStyle(find(part));
  return [fontSize, lineHeight, fontFamily, letterSpacing].join(' ');
};
const oneMark = (): ComposerMark[] => [{ from: 4, to: 8, tone: 'info' }];
const sizeOf = (name: string): number[] => {
  const { width, height } = button(name).element().getBoundingClientRect();
  return [width, height];
};

describe('the draft', () => {
  test.each(['medium', 'large'] as const)('has the letters of a message: %s', async (size) => {
    await render(
      <Conversation
        size={size}
        dock={
          <Composer
            raised
            onSend={nothing}
            defaultValue="A @name"
            marks={() => [{ from: 2, to: 7, tone: 'info' }]}
          />
        }
      >
        <Message from="user">A text</Message>
      </Conversation>,
    );
    expect(type('.nd-composer-text')).toBe(type('.nd-message-body'));
    expect(type('.nd-composer-mirror')).toBe(type('.nd-message-body'));
  });

  test.each([
    ['medium', '13px'],
    ['large', '14px'],
  ] as const)(
    'the words of a small button below a %s draft have %s, and its height stays',
    async (size, letters) => {
      setLook('paper', 'light');
      await render(
        <Conversation
          size={size}
          dock={<Composer onSend={nothing} start={<Button size="small">Fast</Button>} />}
        >
          <Message from="user">A text</Message>
        </Conversation>,
      );
      const element = page.getByRole('button', { name: 'Fast' }).element();
      expect(getComputedStyle(element).fontSize).toBe(letters);
      expect(element.getBoundingClientRect().height).toBe(28);
    },
  );

  test('alone, it is large with `size`, and a suggestion is in italics', async () => {
    await render(<Composer size="large" onSend={nothing} ghostText="Run the tests" />);
    expect(getComputedStyle(find('.nd-composer-text')).fontSize).toBe('15px');
    expect(type('.nd-composer-ghost')).toBe(type('.nd-composer-text'));
    expect(getComputedStyle(find('.nd-composer-hint')).fontStyle).toBe('italic');
    expect(getComputedStyle(find('.nd-composer-text')).fontStyle).toBe('normal');
  });

  test('a mark has room at its sides, and moves no letter', async () => {
    const text = 'Ask @ada for it';
    await render(<Composer onSend={nothing} defaultValue={text} marks={oneMark} />);
    const line = document.createRange();
    line.selectNodeContents(find('.nd-composer-line'));
    const { width } = line.getBoundingClientRect();
    find('.nd-composer-line').textContent = text;
    line.selectNodeContents(find('.nd-composer-line'));
    expect(line.getBoundingClientRect().width).toBeCloseTo(width, 1);
  });
});

test('a file in the field is small and flat, and keeps its height with a bar', async () => {
  await page.viewport(1024, 768);
  await render(
    <Composer
      raised
      onSend={nothing}
      attachments={
        <>
          <FileCard name="a.csv" size={48_210} onRemove={nothing} />
          <FileCard name="b.pdf" progress={0.4} onRemove={nothing} />
          <FileCard name="notes" />
          <FileCard name={`${'long'.repeat(20)}.zip`} size={10} />
          <FileCard name="c.zip" variant="card" />
        </>
      }
    />,
  );
  const cards = [...document.querySelectorAll('.nd-file-card')];
  const flat = cards.slice(0, 4);
  expect(flat.map((card) => card.getBoundingClientRect().height)).toEqual([44, 44, 44, 44]);
  expect(flat.map((card) => getComputedStyle(card).boxShadow)).toEqual(['none', 'none', 'none', 'none']);
  // As wide as its words, so no empty place is before the button.
  for (const card of flat) {
    const { width } = card.getBoundingClientRect();
    expect(width).toBeGreaterThanOrEqual(128);
    expect(width).toBeLessThanOrEqual(288);
  }
  // An icon stands in the tile, because the name already ends with the letters.
  const tiles = flat.map((card) => card.querySelector('.nd-file-card-kind'));
  expect(tiles.map((tile) => [tile?.textContent, tile?.querySelectorAll('.nd-icon').length])).toEqual(
    flat.map(() => ['', 1]),
  );
  expect(new Set(tiles.map((tile) => tile?.getBoundingClientRect().width))).toEqual(new Set([36]));
  expect(cards[4]?.getBoundingClientRect().height).toBeGreaterThan(50);
  await expectNoFaults();
});

test('in a draft on a phone, a long name takes two lines, and its end always shows', async () => {
  await page.viewport(390, 800);
  onTestFinished(() => page.viewport(1024, 768));
  const long = 'quarterly-report-of-the-payments-team-with-every-region-2026.txt';
  await render(
    <Composer
      onSend={nothing}
      attachments={
        <>
          <FileCard name={long} size="14 B" onRemove={nothing} />
          <FileCard name={`very-${long.repeat(2)}`} size="14 B" onRemove={nothing} />
          <FileCard name="a.md" size="14 B" onRemove={nothing} />
        </>
      }
    />,
  );
  const heights = [...document.querySelectorAll<HTMLElement>('.nd-file-card')].map(
    (card) => card.offsetHeight,
  );
  expect(heights).toEqual([60, 60, 44]);
  await expectNoFaults();
});

test.each(['paper', 'transit'])(
  'in a draft on a phone, all files start and end at the same places: %s',
  async (look) => {
    setLook(look, 'light');
    await page.viewport(390, 800);
    await render(
      <Composer
        disabled
        onSend={nothing}
        attachments={
          <>
            <FileCard name="error.txt" size="14 B · Text" onRemove={nothing} />
            <FileCard name="a.md" progress={0.4} onRemove={nothing} />
            <FileCard name="screen.PNG" error="Too large" onRemove={nothing} />
          </>
        }
      />,
    );
    for (const part of ['.nd-file-card', '.nd-file-card-name', '.nd-file-card .nd-button']) {
      const boxes = [...document.querySelectorAll(part)].map((each) => each.getBoundingClientRect());
      expect(boxes).toHaveLength(3);
      expect(new Set(boxes.map(({ left }) => left)).size, part).toBe(1);
      expect(new Set(boxes.map(({ right }) => right)).size, part).toBe(1);
      if (part === '.nd-file-card') expect(boxes.map(({ height }) => height)).toEqual([44, 44, 44]);
    }
    // No frame, also with a fault
    for (const card of document.querySelectorAll('.nd-file-card')) {
      const { borderTopColor, boxShadow } = getComputedStyle(card);
      expect([borderTopColor, boxShadow]).toEqual(['rgba(0, 0, 0, 0)', 'none']);
    }
    await expectNoFaults();
    await page.viewport(1024, 768);
  },
);

test('stop has the size of the send button', async () => {
  await render(<Composer onSend={nothing} running onStop={nothing} sendWhileRunning />);
  expect(sizeOf('Stop')).toEqual([32, 32]);
  expect(sizeOf('Send')).toEqual([32, 32]);
  await expectNoFaults();
});

const draft = (more: Partial<ComponentProps<typeof Composer>>): ReactElement => (
  <Composer onSend={nothing} onFiles={nothing} defaultValue="A draft" {...(more as object)} />
);
const looks = (): string[] =>
  ['.nd-composer', '.nd-composer-text', '[aria-label="Add files"]'].flatMap((part) => {
    const { color, backgroundColor, boxShadow } = getComputedStyle(find(part));
    return [color, backgroundColor, boxShadow];
  });

describe('a field that is off', () => {
  test.each([
    ['paper', 'light'],
    ['paper', 'dark'],
    ['transit', 'light'],
    ['transit', 'dark'],
  ] as const)('looks as each other field that is off: %s %s', async (look, scheme) => {
    setLook(look, scheme);
    onTestFinished(() => setLook('paper', 'light'));
    const screen = await render(
      <>
        <TextInput disabled aria-label="Other" placeholder="Off" />
        <Composer disabled onSend={nothing} placeholder="Off" />
      </>,
    );
    const [other, off] = [getComputedStyle(find('.nd-input')), getComputedStyle(find('.nd-composer'))];
    expect(off.backgroundColor).toBe(other.backgroundColor);
    expect(off.boxShadow).toBe(other.boxShadow);
    const word = (selector: string): string => getComputedStyle(find(selector), '::placeholder').color;
    expect(word('.nd-composer-text')).toBe(word('.nd-input'));
    await expectNoFaults();
    // Over a page, its words must not show through.
    await screen.rerender(<Composer disabled raised onSend={nothing} />);
    const raised = getComputedStyle(find('.nd-composer'));
    expect(raised.backgroundColor).not.toMatch(/, 0(\.\d+)?\)$|\/ 0(\.\d+)?\)$/u);
    // It is active again, and it is a card again.
    await screen.rerender(<Composer onSend={nothing} />);
    expect(getComputedStyle(find('.nd-composer')).boxShadow).not.toBe(other.boxShadow);
  });

  test('looks ready while the application sends, so that nothing flashes', async () => {
    const screen = await render(draft({}));
    const ready = looks();
    await screen.rerender(draft({ busy: true, disabled: true }));
    expect(looks()).toEqual(ready);
    // It takes no letters, and a phone closes its keyboard.
    await expect.element(page.getByRole('textbox', { name: 'Message' })).toBeDisabled();
    await screen.rerender(draft({ disabled: true }));
    await expect.poll(looks).not.toEqual(ready);
  });

  test('takes no words, no files and no focus, and its own buttons still work', async () => {
    const [send, files, press] = [vi.fn<Send>(), vi.fn<(all: File[]) => void>(), vi.fn<() => void>()];
    await render(
      <Composer
        disabled
        reason="This conversation is in the archive."
        defaultValue="A draft"
        onSend={send}
        onFiles={files}
        start={<Button onClick={press}>Model</Button>}
      />,
    );
    const textbox = page.getByRole('textbox', { name: 'Message' });
    await expect.element(textbox).toBeDisabled();
    textbox.element().focus();
    expect(document.activeElement).not.toBe(textbox.element());
    await page.getByRole('button', { name: 'Model' }).click();
    expect(press).toHaveBeenCalledOnce();
    await expect.element(page.getByRole('button', { name: 'Send' })).toHaveAttribute('aria-disabled', 'true');
    const data = new DataTransfer();
    data.items.add(new File(['a'], 'a.txt'));
    for (const kind of ['dragover', 'drop'])
      find('.nd-composer').dispatchEvent(
        new DragEvent(kind, { dataTransfer: data, bubbles: true, cancelable: true }),
      );
    find('.nd-composer').dispatchEvent(new SubmitEvent('submit', { bubbles: true, cancelable: true }));
    await frame();
    expect(document.querySelector('.nd-composer-drop')).toBeNull();
    expect([send.mock.calls.length, files.mock.calls.length]).toEqual([0, 0]);
    await expect.element(textbox).toHaveValue('A draft');
  });
});
