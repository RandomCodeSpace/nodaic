import { createRef, type ReactElement } from 'react';
import { afterEach, describe, expect, test, vi, onTestFinished } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, IconButton, ImageStrip, Prose, ProseImage, RefreshIcon } from '@nodaic/ui';
import { finger, small } from '../../ui/tests/finger.ts';
import {
  Composer,
  Conversation,
  FileCard,
  Message,
  MessageActions,
  SelectionBar,
  type ConversationControl,
  type ConversationProps,
  type SelectedText,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import './story.css';

const nothing = (): void => undefined;

function frame(): Promise<void> {
  return new Promise((resolve) => {
    requestAnimationFrame(() => {
      setTimeout(resolve, 0);
    });
  });
}
async function frames(count = 4): Promise<void> {
  for (let step = 0; step < count; step += 1) await frame();
}

function find(selector: string, root: ParentNode = document): HTMLElement {
  const element = root.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
const view = (): HTMLElement => find('.nd-conversation-view');
const button = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('button', { name });
const topOf = (selector: string): number => find(selector).getBoundingClientRect().top;

const drawing = `data:image/svg+xml,${encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="80" height="60"><rect width="100%" height="100%" fill="#1b51a5"/></svg>')}`;

const longText = 'at run (src/build/steps/copy.ts:120:14) '.repeat(30);

const userCard = (): DOMRect =>
  find('.nd-message[data-from=user] > .nd-message-body').getBoundingClientRect();
const answer = (): DOMRect =>
  find('.nd-message[data-from=assistant] > .nd-message-body').getBoundingClientRect();

const alone = (size?: 'large'): ReactElement => (
  <Message from="user" size={size}>
    {longText}
  </Message>
);

const withActions = (count: number): ReactElement => (
  <Message
    from="user"
    actionsPlace="over"
    actions={
      <MessageActions copy="A">
        {Array.from({ length: count - 1 }, (_, index) => (
          <IconButton key={index} label={`Action ${String(index)}`}>
            <RefreshIcon />
          </IconButton>
        ))}
      </MessageActions>
    }
  >
    {longText}
  </Message>
);
const toolBar = (): DOMRect => find('.nd-message-actions').getBoundingClientRect();

const selected = (): string => document.getSelection()?.toString() ?? '';

function selectWords(): void {
  const text = find('#a p').childNodes[1];
  if (text) document.getSelection()?.setBaseAndExtent(text, 1, text, 10);
}

const both = (
  props: Partial<Extract<ConversationProps, { place?: undefined }>>,
  size?: 'medium' | 'large',
): ReactElement => (
  <div className="box">
    <Conversation {...props}>
      <Message from="user" size={size}>
        {longText}
      </Message>
      <Message from="assistant">{longText}</Message>
    </Conversation>
  </div>
);

const barBox = (): DOMRect => find('.nd-selection-bar').getBoundingClientRect();

const besideAt = (left: number, width: number) => (element: HTMLElement | null) => {
  if (element)
    element.style.cssText = `position: fixed; inset: 0 auto auto ${String(left)}px; width: ${String(width)}px`;
};

/** A finger selects the text. */
async function pressText(): Promise<void> {
  find('#a p').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
  selectWords();
  await expect.element(page.getByRole('toolbar')).toBeVisible();
}

/** Messages with very different heights, so a wrong guess of the browser shows. */
function messages(from: number, to: number): ReactElement[] {
  return Array.from({ length: to - from }, (_, index) => {
    const number = from + index;
    return (
      <Message key={number} id={`m${String(number)}`} from={number % 2 === 0 ? 'user' : 'assistant'}>
        {Array.from({ length: 1 + (Math.abs(number) % 7) * 2 }, (_line, line) => (
          <p key={line} id={`m${String(number)}-${String(line)}`}>
            Part {line} of message {number}
          </p>
        ))}
      </Message>
    );
  });
}

function List({
  from = 0,
  to = 60,
  ...rest
}: { from?: number; to?: number } & ConversationProps): ReactElement {
  return (
    <div className="box">
      <Conversation {...rest}>{messages(from, to)}</Conversation>
    </div>
  );
}

const style = document.createElement('style');
// Only Chromium uses its own scroll anchoring. Without it, it does the same as the others.
style.textContent = '.nd-conversation-view { overflow-anchor: none }';
afterEach(() => style.remove());

describe.each(['as it is', 'without scroll anchoring'])('the browser %s', (kind) => {
  const prepare = async (): Promise<void> => {
    if (kind !== 'as it is') document.head.append(style);
    await page.viewport(700, 600);
  };

  test.each([0, 240])(
    'older messages come in above, and the text stays: %i px from the start',
    async (top) => {
      await prepare();
      const screen = await render(<List start={<Button>Load older messages</Button>} />);
      await frames();
      view().scrollTop = top;
      await frames();
      const read = top === 0 ? '#m0' : '#m2';
      const before = topOf(read);
      for (const from of [-30, -60]) {
        await screen.rerender(<List from={from} start={<Button>Load older messages</Button>} />);
        // The place is correct in the first picture, and it stays when the browser measures the messages above it.
        for (let step = 0; step < 6; step += 1) {
          await frame();
          expect(Math.abs(topOf(read) - before)).toBeLessThanOrEqual(1);
        }
      }
      await expect.element(button('Go to the newest message')).toBeVisible();
    },
  );

  test('a scroll up through messages that nobody saw moves them only by the scroll', async () => {
    await prepare();
    await render(<List />);
    await frames();
    for (let step = 0; step < 25; step += 1) {
      const edge = view().getBoundingClientRect().top;
      const seen = [...document.querySelectorAll('.nd-message p')].find(
        (part) =>
          part.checkVisibility({ contentVisibilityAuto: true }) &&
          part.getBoundingClientRect().top > edge + 60,
      );
      if (!seen || view().scrollTop < 100) break;
      const before = seen.getBoundingClientRect().top;
      view().scrollTop -= 80;
      await frames(3);
      expect(Math.abs(seen.getBoundingClientRect().top - before - 80)).toBeLessThanOrEqual(1);
    }
  });

  test('the wheel moves the text only down, in each picture', async () => {
    await prepare();
    await render(<List />);
    await frames();
    const faults: string[] = [];
    for (let turn = 0; turn < 9; turn += 1) {
      const edge = view().getBoundingClientRect().top;
      const seen = [...document.querySelectorAll('.nd-message p')].find(
        (part) =>
          part.checkVisibility({ contentVisibilityAuto: true }) &&
          part.getBoundingClientRect().top > edge + 40,
      );
      if (!seen) break;
      const start = seen.getBoundingClientRect().top;
      let last = start;
      await userEvent.wheel(view(), { delta: { y: -120 } });
      for (let step = 0; step < 14; step += 1) {
        await frame();
        const now = seen.getBoundingClientRect().top;
        if (now < last - 1 || now > start + 121)
          faults.push(
            `${seen.id} picture ${String(step)}: ${String(last - start)} to ${String(now - start)}`,
          );
        last = now;
      }
    }
    expect(faults).toEqual([]);
    expect(view().scrollHeight - view().scrollTop - view().clientHeight).toBeGreaterThan(600);
  }, 20_000);

  test.each(['#m3', '#m31', '#m59', '#m31-5', '#m2-3'])('goes to %s and lights it', async (target) => {
    await prepare();
    const control = createRef<ConversationControl>();
    await render(<List control={control} />);
    await frames();
    // The light is short, and on a slow computer it is over before a look at the page. So this remembers it.
    const lit = new Set<Node>();
    const lights = new MutationObserver((changes) => {
      for (const { target: part } of changes)
        if (part instanceof Element && part.hasAttribute('data-nd-flash')) lit.add(part);
    });
    lights.observe(view(), { subtree: true, attributeFilter: ['data-nd-flash'] });
    onTestFinished(() => lights.disconnect());
    control.current?.goTo(document.querySelector(target));
    await expect.poll(() => lit.has(find(target))).toBe(true);
    await frames();
    const box = find(target).getBoundingClientRect();
    const edge = view().getBoundingClientRect();
    if (target === '#m59') expect(box.bottom).toBeLessThanOrEqual(edge.bottom);
    else expect(Math.abs(box.top - edge.top - 12)).toBeLessThanOrEqual(1);
    lit.clear();
    control.current?.goTo(find('#m31'), { place: 'center', light: false });
    await frames(8);
    const middle = find('#m31').getBoundingClientRect();
    expect(Math.abs((middle.top + middle.bottom) / 2 - (edge.top + edge.bottom) / 2)).toBeLessThanOrEqual(1);
    expect(lit.size).toBe(0);
    control.current?.toEnd();
    await frames();
    expect(view().scrollHeight - view().scrollTop - view().clientHeight).toBeLessThanOrEqual(1);
  });
});

test('goes to a found word, and a turn of the wheel is stronger', async () => {
  await page.viewport(700, 600);
  const control = createRef<ConversationControl>();
  await render(<List control={control} />);
  await frames();
  const range = document.createRange();
  range.selectNodeContents(find('#m20-4'));
  control.current?.goTo(range, { place: 'center' });
  await expect.poll(() => find('#m20-4').hasAttribute('data-nd-flash')).toBe(true);
  control.current?.goTo(find('#m40'));
  view().dispatchEvent(new WheelEvent('wheel'));
  await frames();
  expect(find('#m40').hasAttribute('data-nd-flash')).toBe(false);
  control.current?.goTo(null);
  control.current?.goTo(document.body);
});

/** An answer that grows below some messages, in a page with a zoom. */
function Growing({
  lines,
  more = 0,
  ...rest
}: { lines: number; more?: number | undefined } & ConversationProps): ReactElement {
  return (
    <div className="box">
      <Conversation {...rest}>
        {messages(0, 12)}
        <Message id="answer" from="assistant">
          {Array.from({ length: lines }, (_, line) => (
            <p key={line}>Line {line} of the answer</p>
          ))}
        </Message>
        {Array.from({ length: more }, (_, index) => (
          <Message key={`own${String(index)}`} from="user">
            One more question
          </Message>
        ))}
      </Conversation>
    </div>
  );
}
const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;

/** The zoom of the browser itself also gives other pixels of the screen. Only Chromium lets a test do it. */
const screenOf = (deviceScaleFactor: number): Promise<unknown> =>
  cdp().send('Emulation.setDeviceMetricsOverride', { width: 0, height: 0, deviceScaleFactor, mobile: false });

/** A turn of the wheel by a person, without its smooth way. */
function turnUp(up: number): void {
  // WebKit for Windows also scrolls for an event that a script made, so the goal comes from the place before it.
  const goal = view().scrollTop - up;
  view().dispatchEvent(new WheelEvent('wheel', { deltaY: -up, bubbles: true }));
  view().scrollTop = goal;
}

describe.each(['as it is', 'without scroll anchoring'])('a reader near the end, the browser %s', (kind) => {
  const start = async (
    props: ConversationProps = {},
  ): Promise<{ grow: (lines: number, more?: number) => Promise<void> }> => {
    if (kind !== 'as it is') document.head.append(style);
    await page.viewport(700, 600);
    const screen = await render(<Growing lines={6} {...props} />);
    await frames();
    expect(toGo()).toBeLessThan(2);
    return {
      grow: async (lines, more) => {
        await screen.rerender(<Growing lines={lines} more={more} {...props} />);
        await frames();
      },
    };
  };

  test.each([5, 12, 28, 100])('%i px above it keeps the place', async (up) => {
    const { grow } = await start();
    const row = '#answer';
    const before = topOf(row);
    turnUp(up);
    await frames(14);
    expect(topOf(row) - before).toBeCloseTo(up, 0);
    const stays = topOf(row);
    // A row above the window gets a new height, and gets lower again.
    for (const height of ['300px', '']) {
      find('#m1').style.minBlockSize = height;
      for (let step = 0; step < 6; step += 1) {
        await frame();
        expect(Math.abs(topOf(row) - stays), `m1 ${height}`).toBeLessThanOrEqual(1);
      }
    }
    // The answer below the edge of the window grows.
    for (const lines of [7, 8, 14]) {
      await grow(lines);
      expect(Math.abs(topOf(row) - stays), `${String(lines)} lines`).toBeLessThanOrEqual(1);
    }
    await expect.element(button('Go to the newest message')).toBeVisible();
    // At the end again, the list follows.
    view().scrollTop = view().scrollHeight;
    await frames();
    await grow(16);
    expect(toGo()).toBeLessThan(2);
    await expect.element(button('Go to the newest message')).not.toBeInTheDocument();
  });

  test('a scroll up is stronger than an answer that grows in each picture', async () => {
    await start();
    const body = find('#answer .nd-message-body');
    for (let step = 0; step < 12; step += 1) {
      body.append(Object.assign(document.createElement('p'), { textContent: 'One more line' }));
      await frame();
      if (step === 6) {
        turnUp(6);
      }
    }
    expect(toGo()).toBeGreaterThan(60);
  });

  test('the button, a new message and `toEnd` go to the end, and the list follows again', async () => {
    const control = createRef<ConversationControl>();
    const change = vi.fn<(atEnd: boolean) => void>();
    const { grow } = await start({ control, onAtEndChange: change });
    await grow(6, 1);
    expect(toGo()).toBeLessThan(2);
    turnUp(10);
    await frames();
    expect(change).not.toHaveBeenCalled();
    await grow(12, 1);
    expect(change).toHaveBeenLastCalledWith(false);
    await button('Go to the newest message').click();
    await frames();
    expect(change).toHaveBeenLastCalledWith(true);
    expect(toGo()).toBeLessThan(2);
    await grow(14, 1);
    expect(toGo()).toBeLessThan(2);
    turnUp(10);
    await frames();
    control.current?.toEnd();
    await grow(14, 2);
    expect(toGo()).toBeLessThan(2);
  });

  test.each(['1', '1.1', '0.9', '1.25'])(
    'follows an answer at the end, with a zoom of %s and parts of a pixel',
    async (zoom) => {
      const root = document.documentElement;
      root.style.setProperty('zoom', zoom);
      onTestFinished(() => {
        root.style.removeProperty('zoom');
      });
      if (server.browser === 'chromium') {
        await screenOf(Number(zoom));
        onTestFinished(async () => {
          await cdp().send('Emulation.clearDeviceMetricsOverride');
        });
      }
      await start();
      const body = find('#answer .nd-message-body');
      for (let step = 0; step < 30; step += 1) {
        const line = Object.assign(document.createElement('p'), { textContent: 'One more line' });
        line.style.blockSize = `${String(7 + step * 0.37)}px`;
        body.append(line);
        await frame();
        if (step % 5 === 0) await frames(2);
      }
      await frames();
      expect(toGo()).toBeLessThan(2);
    },
  );

  test('a row that goes away in the same picture is no scroll of the reader', async () => {
    await start();
    const body = find('#answer .nd-message-body');
    for (let step = 0; step < 6; step += 1) {
      const last = body.lastElementChild;
      last?.remove();
      // Someone reads the layout, so the browser cuts the place to the lower content.
      expect(view().scrollTop).toBeGreaterThan(0);
      body.append(Object.assign(document.createElement('p'), { textContent: 'One' }));
      await frames(2);
    }
    body.append(Object.assign(document.createElement('p'), { textContent: 'One' }));
    await frames();
    expect(toGo()).toBeLessThan(2);
  });

  test('a real turn of the wheel ends the following', async () => {
    const { grow } = await start();
    // WebKit loses some of these events.
    for (let step = 0; step < 20 && toGo() < 4; step += 1) {
      await userEvent.wheel(view(), { delta: { y: -12 } });
      await frames(12);
    }
    const [left, before] = [toGo(), topOf('#answer')];
    expect(left).toBeGreaterThan(4);
    expect(left).toBeLessThan(32);
    await grow(9);
    expect(Math.abs(topOf('#answer') - before)).toBeLessThanOrEqual(1);
  });
});

test('says when the reader leaves the end, and gives the box that scrolls', async () => {
  await page.viewport(700, 600);
  const change = vi.fn<(atEnd: boolean) => void>();
  const box = createRef<HTMLElement>();
  const screen = await render(<List scrollRef={box} onAtEndChange={change} />);
  await frames();
  expect(box.current).toBe(view());
  expect(change).not.toHaveBeenCalled();
  view().scrollTop -= 200;
  await frames();
  expect(change).toHaveBeenLastCalledWith(false);
  view().scrollTop -= 200;
  await frames();
  expect(change).toHaveBeenCalledOnce();
  await screen.rerender(<List scrollRef={box} onAtEndChange={change} newMessages={3} />);
  await button('Go to the newest message, 3 new messages').click();
  await frames();
  expect(change).toHaveBeenCalledTimes(2);
  expect(change).toHaveBeenLastCalledWith(true);
  // The application can show or hide the button.
  await expect.element(button('Go to the newest message')).not.toBeInTheDocument();
  await screen.rerender(<List toEndButton />);
  await expect.element(button('Go to the newest message')).toBeVisible();
  view().scrollTop -= 200;
  await screen.rerender(<List toEndButton={false} />);
  await frames();
  await expect.element(button('Go to the newest message')).not.toBeInTheDocument();
});

describe('a dock', () => {
  const composer = <Composer onSend={nothing} />;

  test('the last message ends above it, also when the field grows', async () => {
    await page.viewport(700, 600);
    const screen = await render(<List dock={composer} />);
    await frames();
    const free = (): number => topOf('.nd-composer') - find('#m59').getBoundingClientRect().bottom;
    expect(free()).toBeGreaterThanOrEqual(0);
    await userEvent.fill(page.getByRole('textbox'), 'One\n'.repeat(8));
    await frames();
    expect(free()).toBeGreaterThanOrEqual(0);
    expect(free()).toBeLessThan(40);
    view().scrollTop -= 300;
    await frames();
    const jump = button('Go to the newest message').element().getBoundingClientRect();
    expect(jump.bottom).toBeLessThanOrEqual(topOf('.nd-composer'));
    // 44 px for a finger, and 32 px for the eye
    expect([jump.width, jump.height]).toEqual([44, 44]);
    const { top, bottom, left, right } = getComputedStyle(find('.nd-conversation-jump'), '::before');
    expect([top, bottom, left, right]).toEqual(['6px', '6px', '12px', '0px']);
    await expectNoFaults();
    // A list that is not high has nothing to scroll.
    await screen.rerender(<List to={1} dock={composer} />);
    await userEvent.fill(page.getByRole('textbox'), '');
    await frames();
    expect(view().scrollHeight).toBe(view().clientHeight);
  });

  test('an element with the focus comes above it', async () => {
    await page.viewport(700, 600);
    await render(
      <div className="box">
        <Conversation dock={composer}>
          {Array.from({ length: 30 }, (_, index) => (
            <Message key={index} from="assistant">
              <Button id={`b${String(index)}`}>Button {index}</Button>
            </Message>
          ))}
        </Conversation>
      </div>,
    );
    await frames();
    view().scrollTop = 0;
    await frames();
    find('#b0').focus();
    for (let step = 1; step < 14; step += 1) {
      await userEvent.keyboard('{Tab}');
      await frames(2);
      expect(document.activeElement?.id).toBe(`b${String(step)}`);
      expect(find(`#b${String(step)}`).getBoundingClientRect().bottom).toBeLessThanOrEqual(
        topOf('.nd-composer'),
      );
    }
  });
});

const drawn = (id: string): boolean => find(`${id} p`).checkVisibility({ contentVisibilityAuto: true });

test('the browser does not draw a far part with a mark', async () => {
  await page.viewport(700, 600);
  await render(
    <div className="box">
      <Conversation>
        <Message from="assistant">
          {Array.from({ length: 80 }, (_, index) => (
            <div key={index} data-nd-skip id={`s${String(index)}`}>
              <p>Step {index}</p>
            </div>
          ))}
        </Message>
      </Conversation>
    </div>,
  );
  await frames();
  expect(drawn('#s79')).toBe(true);
  expect(drawn('#s0')).toBe(false);
});

const message = (state?: 'sending'): ReactElement => (
  <Message from="user" author="You" state={state}>
    Hello
  </Message>
);

/** A person sees the buttons. */
const shows = (from: string): boolean => {
  const actions = find(`[data-from="${from}"] .nd-message-actions`);
  const icon = actions.querySelector('.nd-icon') ?? actions;
  return getComputedStyle(actions).opacity === '1' && getComputedStyle(icon).visibility === 'visible';
};

test('a large message has the letters and the lines of a large Prose', async () => {
  await page.viewport(700, 700);
  const text = 'An answer with some words, which needs more than one line in this box. '.repeat(6);
  const [prose, own, all, medium] = ['prose', 'own', 'all', 'medium'];
  for (const look of ['paper', 'transit']) {
    setLook(look, 'light');
    const screen = await render(
      <>
        <Message id={prose} from="assistant">
          <Prose size="large">
            <p>{text}</p>
          </Prose>
        </Message>
        <Message id={own} from="assistant" size="large">
          <p>{text}</p>
        </Message>
        <Conversation size="large">
          <Message id={all} from="assistant">
            <p>{text}</p>
          </Message>
          <Message id={medium} from="assistant" size="medium">
            <p>{text}</p>
          </Message>
        </Conversation>
      </>,
    );
    await frames();
    const letters = (id: string): unknown[] => {
      const part = find(`#${id} p`);
      const { fontSize, lineHeight, fontFamily, fontWeight, letterSpacing } = getComputedStyle(part);
      return [fontSize, lineHeight, fontFamily, fontWeight, letterSpacing, part.offsetHeight];
    };
    expect(letters(own)).toEqual(letters(prose));
    expect(letters(all)).toEqual(letters(prose));
    expect(letters(prose).slice(0, 2)).toEqual(['15px', '25px']);
    expect(letters(medium)[0]).toBe(look === 'paper' ? '14px' : '14.5px');
    await screen.unmount();
  }
});

describe('Message', () => {
  test('a message that is not confirmed looks different, and keeps its height', async () => {
    const screen = await render(message('sending'));
    const root = find('.nd-message');
    const { height } = root.getBoundingClientRect();
    expect(getComputedStyle(find('.nd-message-body')).borderTopStyle).toBe('dashed');
    await expect.element(page.getByText('Not sent yet')).toBeInTheDocument();
    await screen.rerender(message());
    expect(root.getBoundingClientRect().height).toBe(height);
    expect(getComputedStyle(find('.nd-message-body')).borderTopStyle).toBe('solid');
  });

  const over = (
    <div className="box">
      <Conversation>
        <Message from="assistant" actions={<MessageActions copy="A" onAgain={nothing} />} actionsPlace="over">
          <p>An answer</p>
        </Message>
        <Message from="user" actions={<MessageActions copy="A" onAgain={nothing} />} actionsPlace="over">
          Hello
        </Message>
      </Conversation>
    </div>
  );

  test('actions over a message take no room, and show with the pointer and the focus', async () => {
    await page.viewport(700, 600);
    const screen = await render(<Message from="user">Hello</Message>);
    const { height } = find('.nd-message').getBoundingClientRect();
    await screen.rerender(over);
    await frames();
    expect(find('[data-from="user"]').getBoundingClientRect().height).toBeCloseTo(height, 2);
    expect(shows('user')).toBe(false);
    await userEvent.hover(page.getByText('Hello'));
    expect(shows('user')).toBe(true);
    expect(shows('assistant')).toBe(false);
    // They are beside the card, and not over its text.
    const card = find('[data-from="user"] > .nd-message-body').getBoundingClientRect();
    expect(find('[data-from="user"] .nd-message-actions').getBoundingClientRect().right).toBeLessThan(
      card.left,
    );
    find('[data-from="assistant"] button').focus();
    expect(shows('assistant')).toBe(true);
    await expectNoFaults();
  });

  test.each([390, 800])('the actions never lie on the words of an own message: %i px', async (width) => {
    await page.viewport(width, 600);
    for (const count of [1, 2, 3, 4, 6]) {
      const screen = await render(<Conversation>{withActions(count)}</Conversation>);
      await userEvent.hover(find('.nd-message-body'));
      expect(shows('user')).toBe(true);
      expect(toolBar().right).toBeLessThan(userCard().left);
      expect(toolBar().left).toBeGreaterThanOrEqual(find('.nd-message').getBoundingClientRect().left);
      expect(find('.nd-message-actions').scrollWidth).toBeLessThanOrEqual(toolBar().width);
      // Up to three buttons are in one line.
      if (count < 4) expect(toolBar().height).toBeLessThan(40);
      await screen.unmount();
    }
  });

  test.runIf(server.browser === 'chromium')(
    'on a phone, the actions go away after a touch, and get a row for a key',
    async () => {
      await page.viewport(390, 600);
      await finger(true);
      try {
        await render(<Conversation>{withActions(2)}</Conversation>);
        expect(matchMedia('(hover: none)').matches).toBe(true);
        const first = find('.nd-message-actions button');
        first.focus({ focusVisible: false });
        expect(shows('user')).toBe(false);
        first.blur();
        await userEvent.keyboard('{Tab}');
        while (document.activeElement !== first) await userEvent.keyboard('{Tab}');
        expect(shows('user')).toBe(true);
        const words = document.createRange();
        words.selectNode(find('.nd-message-body').firstChild ?? document.body);
        expect(toolBar().top).toBeGreaterThanOrEqual(words.getBoundingClientRect().bottom - 1);
        expect(toolBar().bottom).toBeLessThanOrEqual(userCard().bottom);
      } finally {
        await finger(false);
      }
    },
  );

  test('a long press with a finger opens them as a menu', async () => {
    await page.viewport(390, 600);
    await render(over);
    const card = find('[data-from="user"] > .nd-message-body');
    const { left, top } = card.getBoundingClientRect();
    const send = (type: string, x = left + 9): void => {
      card.dispatchEvent(
        new PointerEvent(type, { pointerType: 'touch', bubbles: true, clientX: x, clientY: top + 9 }),
      );
    };
    // A finger that scrolls is no long press.
    send('pointerdown');
    send('pointermove', left + 40);
    await new Promise((resolve) => setTimeout(resolve, 600));
    expect(find('[data-from="user"]').hasAttribute('data-nd-held')).toBe(false);
    send('pointerdown');
    await expect.poll(() => find('[data-from="user"]').dataset['ndHeld']).toBe('below');
    send('pointerup');
    const menu = find('[data-from="user"] .nd-message-actions').getBoundingClientRect();
    expect(menu.height).toBeGreaterThan(60);
    const names = [...document.querySelectorAll('[data-from="user"] .nd-message-actions button')];
    // The browser cuts nothing of it, also below the message.
    for (const item of names) {
      const box = item.getBoundingClientRect();
      const hit = document.elementFromPoint(box.left + 60, box.top + box.height / 2);
      expect(hit?.closest('button')).toBe(item);
    }
    await page.getByRole('button', { name: 'Answer again' }).nth(1).click();
    expect(find('[data-from="user"]').hasAttribute('data-nd-held')).toBe(false);
  });

  test('a high message is cut', async () => {
    await page.viewport(700, 900);
    await render(
      <Message from="user" cut>
        {Array.from({ length: 40 }, (_, index) => (
          <p key={index}>Line {index}</p>
        ))}
      </Message>,
    );
    await expect.element(button('Show all')).toBeVisible();
    expect(find('.nd-message').offsetHeight).toBeLessThan(330);
    await button('Show all').click();
    expect(find('.nd-message').offsetHeight).toBeGreaterThan(600);
    await expect.element(button('Show less')).toBeVisible();
  });
});

const select = (from: string, to = from): void => {
  const range = document.createRange();
  range.setStart(find(from).firstChild ?? document.body, 4);
  range.setEnd(find(to).firstChild ?? document.body, 10);
  const selection = document.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);
};

describe('the card of the user', () => {
  test.each(['ltr', 'rtl'])('leaves room at its start on a phone, %s', async (direction) => {
    document.documentElement.dir = direction;
    try {
      await page.viewport(390, 700);
      await render(both({}));
      const start = direction === 'ltr' ? userCard().left - answer().left : answer().right - userCard().right;
      const end = direction === 'ltr' ? answer().right - userCard().right : userCard().left - answer().left;
      expect(start).toBeCloseTo(40, 0);
      expect(end).toBeCloseTo(0, 0);
    } finally {
      document.documentElement.removeAttribute('dir');
    }
  });

  test('has 88 % of the column, and never more than 45rem', async () => {
    await page.viewport(1300, 700);
    const screen = await render(alone());
    expect(userCard().width).toBeCloseTo(45 * 16, 0);
    // The list has a width of its own.
    await screen.rerender(both({ size: 'large' }));
    expect(userCard().width).toBeCloseTo(answer().width * 0.88, 0);
  });

  test('is low for one line, and the words have the same space on each side', async () => {
    const screen = await render(
      <Message from="user" size="large">
        Thanks
      </Message>,
    );
    expect(userCard().height).toBeCloseTo(37, 0);
    const words = document.createRange();
    words.selectNodeContents(find('.nd-message-body'));
    expect(words.getBoundingClientRect().left - userCard().left).toBeCloseTo(14, 0);
    await screen.unmount();
  });
});

describe('SelectionBar', () => {
  const box = createRef<HTMLElement>();
  function Quotes({ quote }: { quote: (selected: SelectedText) => void }): ReactElement {
    return (
      <div className="box">
        <Conversation scrollRef={box}>
          <Message id="a" from="assistant">
            <p>The first answer</p>
          </Message>
          <Message id="b" from="assistant">
            <p>The second answer</p>
          </Message>
        </Conversation>
        <SelectionBar within={box} copy actions={[{ label: 'Quote', onSelect: quote }]} />
        <p id="outside">A text of the page</p>
      </div>
    );
  }

  test('stands at the text, and the text stays selected', async () => {
    await page.viewport(700, 600);
    const quote = vi.fn<(selected: SelectedText) => void>();
    await render(<Quotes quote={quote} />);
    select('#a p');
    await expect.element(page.getByRole('toolbar', { name: 'Actions for the selected text' })).toBeVisible();
    await expectNoFaults();
    const bar = find('.nd-selection-bar').getBoundingClientRect();
    const text = document.getSelection()?.getRangeAt(0).getBoundingClientRect();
    const apart = Math.max((text?.top ?? 0) - bar.bottom, bar.top - (text?.bottom ?? 0));
    expect(apart).toBeGreaterThanOrEqual(0);
    expect(apart).toBeLessThan(12);
    // Each button has its word.
    expect(
      [...document.querySelectorAll<HTMLElement>('.nd-selection-bar button')].map((one) => one.innerText),
    ).toEqual(['Quote', 'Copy']);
    const [bars, last] = ['.nd-selection-bar', '.nd-selection-bar button:last-of-type'].map(
      (name) => find(name).getBoundingClientRect().right,
    );
    expect((bars ?? 99) - (last ?? 0)).toBeLessThan(6);
    expect(find('.nd-copy-words').getBoundingClientRect().width).toBeCloseTo(
      find('.nd-copy-word[data-shown]').getBoundingClientRect().width,
      0,
    );
    await button('Quote').click();
    expect(quote.mock.calls[0]?.[0].text).toBe('first ');
    expect(quote.mock.calls[0]?.[0].message?.id).toBe('a');
    expect(document.getSelection()?.toString()).toBe('first ');
    await expect.element(page.getByRole('toolbar')).not.toBeInTheDocument();
    // Two messages
    select('#a p', '#b p');
    await expect.element(button('Quote')).toBeVisible();
    await button('Quote').click();
    expect(quote.mock.calls[1]?.[0].message).toBeNull();
  });

  const toolbar = page.getByRole('toolbar', { name: 'Actions for the selected text' });
  /** The page has a control before the text, in the text, behind it and after the list. */
  function Page(): ReactElement {
    return (
      <div className="box">
        <Button>Before</Button>
        <Conversation scrollRef={box}>
          <Message id="a" from="assistant">
            <p>
              <a href="#one">One</a> The first answer <a href="#two">Two</a>
            </p>
          </Message>
        </Conversation>
        <Button>After</Button>
        <SelectionBar within={box} copy actions={[{ label: 'Quote', onSelect: nothing }]} />
      </div>
    );
  }

  test('is the next stop of the Tab key after the text, and then the page goes on', async () => {
    await render(<Page />);
    selectWords();
    await expect.element(toolbar).toBeVisible();
    expect(document.activeElement).toBe(document.body);
    await userEvent.keyboard('{Tab}');
    await expect.element(button('Quote')).toHaveFocus();
    expect(selected()).toBe('The first');
    await userEvent.keyboard('{Tab}');
    await expect.element(button('Copy')).toHaveFocus();
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await expect.element(button('Quote')).toHaveFocus();
    await userEvent.keyboard('{Tab}{Tab}');
    await expect.element(page.getByRole('link', { name: 'Two' })).toHaveFocus();
    expect(selected()).toBe('The first');
    // The user left the bar, so it takes no more keys.
    await userEvent.keyboard('{Tab}');
    await expect.element(button('After')).toHaveFocus();
    await expect.element(toolbar).toBeVisible();
  });

  test('gives the focus back, and the text stays selected', async () => {
    await render(<Page />);
    const one = page.getByRole('link', { name: 'One' });
    one.element().focus();
    selectWords();
    await expect.element(toolbar).toBeVisible();
    await expect.element(one).toHaveFocus();
    await userEvent.keyboard('{Tab}');
    await expect.element(button('Quote')).toHaveFocus();
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    await expect.element(one).toHaveFocus();
    // From outside of the text, the keys are for the page.
    button('Before').element().focus();
    await userEvent.keyboard('{Shift>}{Tab}{/Shift}');
    expect(document.activeElement?.closest('.nd-selection-bar') ?? null).toBeNull();
    one.element().focus();
    selectWords();
    await expect.element(toolbar).toBeVisible();
  });

  test('takes one Escape for itself, and the page gets the next one', async () => {
    const keys: string[] = [];
    const listen = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') keys.push(event.key);
    };
    document.addEventListener('keydown', listen);
    onTestFinished(() => document.removeEventListener('keydown', listen));
    await render(<Page />);
    const one = page.getByRole('link', { name: 'One' });
    for (const steps of ['', '{Tab}', '{Tab}{Tab}']) {
      one.element().focus();
      document.getSelection()?.removeAllRanges();
      await expect.element(toolbar).not.toBeInTheDocument();
      selectWords();
      await expect.element(toolbar).toBeVisible();
      if (steps) await userEvent.keyboard(steps);
      keys.length = 0;
      await userEvent.keyboard('{Escape}');
      await expect.element(toolbar).not.toBeInTheDocument();
      expect(keys).toEqual([]);
      expect(selected()).toBe('The first');
      await expect.element(one).toHaveFocus();
      await userEvent.keyboard('{Escape}');
      expect(keys).toEqual(['Escape']);
    }
  });

  test('goes below a text at the upper edge of the box, and not over the part above it', async () => {
    await page.viewport(700, 600);
    await render(
      <>
        <Button>The head of the page</Button>
        <Quotes quote={nothing} />
      </>,
    );
    select('#a p');
    await expect.element(toolbar).toBeVisible();
    const text = document.getSelection()?.getRangeAt(0).getBoundingClientRect();
    expect((text?.top ?? 0) - view().getBoundingClientRect().top).toBeLessThan(40);
    expect(barBox().top).toBeGreaterThan(text?.bottom ?? 999);
  });

  test('stays in the box of the text, and not over a part beside it', async () => {
    await page.viewport(900, 600);
    const screen = await render(
      <div ref={besideAt(250, 400)}>
        <Page />
      </div>,
    );
    const start = find('#a p a').firstChild;
    document.getSelection()?.setBaseAndExtent(start ?? document.body, 0, start ?? document.body, 2);
    await expect.element(toolbar).toBeVisible();
    expect(barBox().left).toBeCloseTo(view().getBoundingClientRect().left, 0);
    // The box is narrower than the bar, so only the window counts.
    await screen.rerender(
      <div ref={besideAt(850, 50)}>
        <Page />
      </div>,
    );
    window.dispatchEvent(new Event('resize'));
    await expect.poll(() => Math.round(barBox().right)).toBe(892);
  });

  describe('with a finger', () => {
    test('stands at the lower edge of the box, above the dock and the keyboard', async () => {
      await page.viewport(390, 700);
      await render(
        <div className="box">
          <Conversation scrollRef={box} dock={<Composer onSend={nothing} />}>
            <Message id="a" from="assistant">
              <p>
                <b>One</b> The first answer
              </p>
            </Message>
          </Conversation>
          <SelectionBar within={box} copy actions={[{ label: 'Quote', onSelect: nothing }]} />
        </div>,
      );
      await pressText();
      const dock = find('.nd-conversation-dock').getBoundingClientRect();
      // The button to the end has its room below it.
      expect(dock.top - barBox().bottom).toBeGreaterThanOrEqual(50);
      expect(dock.top - barBox().bottom).toBeLessThan(64);
      const { left, right } = view().getBoundingClientRect();
      expect(Math.abs(barBox().left - left - (right - barBox().right))).toBeLessThanOrEqual(2);
      // The keyboard covers the dock.
      const visual = window.visualViewport;
      if (!visual) throw new Error('No visual viewport');
      Object.defineProperty(visual, 'height', { value: 200, configurable: true });
      onTestFinished(() => {
        Reflect.deleteProperty(visual, 'height');
        visual.dispatchEvent(new Event('resize'));
      });
      visual.dispatchEvent(new Event('resize'));
      expect(barBox().bottom).toBeLessThanOrEqual(200);
      expect(barBox().bottom).toBeGreaterThan(185);
    });

    test('never covers a handle of the selection or the button at the foot', async () => {
      const chromium = server.browser === 'chromium';
      await page.viewport(390, 700);
      if (chromium) await finger(true);
      onTestFinished(async () => {
        if (chromium) await finger(false);
      });
      await render(
        <div ref={(element) => element?.style.setProperty('height', '560px')} className="box">
          <Conversation scrollRef={box} toEndButton dock={<Composer onSend={nothing} />}>
            <Message id="a" from="assistant">
              {Array.from({ length: 40 }, (_, line) => (
                <p key={line}>Line {line} of a long answer</p>
              ))}
            </Message>
          </Conversation>
          <SelectionBar within={box} copy actions={[{ label: 'Quote', onSelect: nothing }]} />
        </div>,
      );
      await frames();
      const lines = [...document.querySelectorAll('#a p')];
      const inView = lines.filter((line) => {
        const { top, bottom } = line.getBoundingClientRect();
        const edges = view().getBoundingClientRect();
        return top >= edges.top && bottom <= edges.bottom;
      });
      expect(inView.length).toBeGreaterThan(8);
      find('#a p').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' }));
      const starts = [lines[2], inView[0], inView[4], inView.at(-1)];
      for (const first of starts)
        for (const last of inView.filter((_, at) => at % 3 === 0 || at === inView.length - 1)) {
          const [from, to] = [first?.firstChild, last.lastChild];
          if (
            !from ||
            !to ||
            (first && first.compareDocumentPosition(last) & Node.DOCUMENT_POSITION_PRECEDING)
          )
            continue;
          document.getSelection()?.setBaseAndExtent(from, 1, to, 3);
          // While the finger pulls, the bar is away.
          await expect.element(toolbar).not.toBeInTheDocument();
          await expect.element(toolbar).toBeVisible();
          const name = `${first?.textContent ?? ''} to ${last.textContent}`;
          const range = document.getSelection()?.getRangeAt(0);
          const texts = [...(range?.getClientRects() ?? [])];
          for (const text of [texts[0], texts.at(-1)]) {
            const { top = 0, bottom = 0 } = text ?? {};
            expect(barBox().bottom <= top - 16 || barBox().top >= bottom + 28, name).toBe(true);
          }
          expect(barBox().top).toBeGreaterThanOrEqual(view().getBoundingClientRect().top);
          expect(barBox().bottom).toBeLessThan(find('.nd-conversation-jump').getBoundingClientRect().top);
        }
      if (chromium) expect(small()).toEqual([]);
    }, 40_000);

    test('stands at the upper edge of a low box', async () => {
      await page.viewport(390, 700);
      await render(
        <div ref={(element) => element?.style.setProperty('height', '90px')} className="box">
          <Conversation scrollRef={box}>
            <Message id="a" from="assistant">
              <p>
                <b>One</b> The first answer
              </p>
            </Message>
          </Conversation>
          <SelectionBar within={box} actions={[{ label: 'Quote', onSelect: nothing }]} />
        </div>,
      );
      await pressText();
      expect(barBox().top - view().getBoundingClientRect().top).toBeGreaterThanOrEqual(0);
      expect(barBox().top - view().getBoundingClientRect().top).toBeLessThan(12);
    });
  });

  test('is not for a text outside, and goes away with the selection', async () => {
    await render(<Quotes quote={nothing} />);
    select('#outside');
    await new Promise((resolve) => setTimeout(resolve, 300));
    await expect.element(page.getByRole('toolbar')).not.toBeInTheDocument();
    select('#a p');
    await expect.element(page.getByRole('toolbar')).toBeVisible();
    document.getSelection()?.removeAllRanges();
    await expect.element(page.getByRole('toolbar')).not.toBeInTheDocument();
  });
});

// `VITE_SHOTS=1` writes pictures of the page, to look at them.
test.runIf(import.meta.env['VITE_SHOTS'])(
  'pictures',
  async () => {
    const box = createRef<HTMLElement>();
    const actions = <MessageActions copy="A" onAgain={nothing} />;
    const all = (
      <div className="story-main shot-page">
        <Conversation
          scrollRef={box}
          newMessages={3}
          toEndButton
          start={<Button size="small">Load older messages</Button>}
          dock={<Composer onSend={nothing} placeholder="Ask a question" />}
        >
          <Message id="first" from="user" author="You" actions={actions} actionsPlace="over">
            Why did the release build fail last night?
          </Message>
          <Message id="answer" from="assistant" author="Assistant" actions={actions} actionsPlace="over">
            <p>
              The build failed in the last step. Two tests of the table did not end in time. The same tests
              passed in the run before, so the cause is not the last change of the code.
            </p>
          </Message>
          <Message id="long" from="user" author="You" cut>
            {Array.from({ length: 20 }, (_, index) => (
              <p key={index}>Line {index} of a long log</p>
            ))}
          </Message>
          <Message from="user" author="You" state="sending">
            Which call is the slowest?
          </Message>
          {messages(0, 4)}
        </Conversation>
        <SelectionBar within={box} copy actions={[{ label: 'Quote', onSelect: nothing }]} />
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
        await page.viewport(width, 820);
        const screen = await render(all);
        await document.fonts.ready;
        await frames();
        view().scrollTop = 0;
        await frames();
        const text = find('#answer p').firstChild;
        if (width === 800) await userEvent.hover(find('#first p, #first .nd-message-body'));
        else find('#first').setAttribute('data-nd-held', 'below');
        if (text) document.getSelection()?.setBaseAndExtent(text, 130, text, 160);
        await new Promise((resolve) => setTimeout(resolve, 300));
        await page.screenshot({ path: `__screenshots__/list-${look}-${scheme}-${String(width)}.png` });
        document.getSelection()?.removeAllRanges();
        await screen.unmount();
      }
    }
  },
  60_000,
);

test.each(['paper', 'transit'] as const)('a picture lies directly on an own message: %s', async (look) => {
  setLook(look, 'light');
  onTestFinished(() => setLook('paper', 'light'));
  const picture = { src: drawing, alt: 'Sales', width: 80, height: 60 };
  await render(
    <Message
      from="user"
      attachments={<ImageStrip label="Pictures" images={[picture, { ...picture, alt: 'Costs' }]} />}
    >
      <ProseImage {...picture} />
    </Message>,
  );
  const card = getComputedStyle(find('.nd-message-body'));
  const pictures = [...document.querySelectorAll<HTMLElement>('.nd-prose-image')];
  expect(pictures).toHaveLength(3);
  for (const box of pictures) {
    const own = getComputedStyle(box);
    // No part of the picture has a color of its own, so nothing shows at its edge.
    for (const { backgroundColor, boxShadow } of [own, getComputedStyle(find('img', box))])
      expect([backgroundColor, boxShadow]).toEqual(['rgba(0, 0, 0, 0)', 'none']);
    expect(own.borderTopWidth).toBe('0px');
    expect(Number.parseFloat(own.borderRadius)).toBeLessThan(Number.parseFloat(card.borderRadius));
  }
});

test.each([
  ['paper', 'ltr'],
  ['paper', 'rtl'],
  ['transit', 'ltr'],
] as const)('a low file has the same space at both ends: %s, %s', async (look, direction) => {
  setLook(look, 'light');
  document.documentElement.dir = direction;
  onTestFinished(() => {
    setLook('paper', 'light');
    document.documentElement.removeAttribute('dir');
  });
  await render(
    <>
      <FileCard name="run.log" variant="line" size={1000} />
      <FileCard name="run.log" variant="line" progress={0.4} />
      <FileCard name="run.log" variant="line" size={1000} onRemove={nothing} />
    </>,
  );
  for (const card of document.querySelectorAll('.nd-file-card')) {
    const box = card.getBoundingClientRect();
    const letters = document.createRange();
    letters.selectNodeContents(find('.nd-file-card-kind', card));
    const start = letters.getBoundingClientRect();
    const end = find('.nd-button .nd-icon, .nd-progress, .nd-file-card-detail', card);
    const last = (card.querySelector('.nd-button .nd-icon, .nd-progress') ?? end).getBoundingClientRect();
    const sides = [
      start.left - box.left,
      box.right - start.right,
      last.left - box.left,
      box.right - last.right,
    ];
    const [first = 0, , , after = 0] = direction === 'ltr' ? sides : [sides[1], 0, 0, sides[2]];
    expect(Math.abs(first - after), card.textContent).toBeLessThanOrEqual(2.1);
    expect(after).toBeGreaterThan(7);
  }
});

test.each(['paper', 'transit'] as const)(
  'each form of a file has the quiet ground of an own message: %s',
  async (look) => {
    setLook(look, 'dark');
    onTestFinished(() => setLook('paper', 'light'));
    const files = (
      <>
        <FileCard name="a.pdf" />
        <FileCard name="b.pdf" variant="line" />
        <FileCard name="c.pdf" variant="compact" />
      </>
    );
    await render(<Message from="user" attachments={files} />);
    const styles = [...document.querySelectorAll('.nd-file-card')].map((file) => {
      const { backgroundColor, boxShadow } = getComputedStyle(file);
      return `${backgroundColor} ${boxShadow}`;
    });
    expect(styles).toHaveLength(3);
    expect(new Set(styles).size).toBe(1);
  },
);
