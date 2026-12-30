import { CloseIcon, EditIcon, IconButton, Menu, MenuItem, MoreIcon, SearchIcon } from '@nodaic/ui';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { movement } from '../../ui/tests/popups.tsx';
import { Composer, Conversation, Message, MessageActions } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const long = 'Start again from this message with a different model and all of its files';
const reason = 'The answer still grows. Wait for its end.';
const words =
  'Please compare the invoices of January with the invoices of February and March, and tell me who pays late.';

function Tools({ act = nothing, item = nothing }: { act?: () => void; item?: () => void }): ReactElement {
  return (
    <MessageActions copy="a" onAgain={nothing}>
      <IconButton label="Edit" size="small" onClick={act}>
        <EditIcon />
      </IconButton>
      <IconButton label={long} size="tiny" onClick={act}>
        <SearchIcon />
      </IconButton>
      <IconButton label="Go back to here" size="small" disabled reason={reason} onClick={act}>
        <CloseIcon />
      </IconButton>
      <Menu
        trigger={
          <IconButton label="More" size="small">
            <MoreIcon />
          </IconButton>
        }
      >
        <MenuItem onClick={item}>One</MenuItem>
      </Menu>
      <time>9:14 AM</time>
    </MessageActions>
  );
}

const lines = (count: number): ReactElement[] =>
  Array.from({ length: count }, (_, at) => (
    <Message key={at} from={at % 2 ? 'assistant' : 'user'}>
      Line {at} of the talk
    </Message>
  ));

interface TalkProps {
  before?: number;
  after?: number;
  from?: 'user' | 'assistant';
  text?: ReactNode;
  act?: () => void;
  item?: () => void;
  around?: boolean;
}

function Talk({
  before = 1,
  after = 12,
  from = 'user',
  text = words,
  act,
  item,
  around,
}: TalkProps): ReactElement {
  const message = (
    <Message id="held" from={from} actionsPlace="over" actions={<Tools act={act} item={item} />}>
      {text}
    </Message>
  );
  return (
    <div ref={(element) => element?.setAttribute('style', 'display: grid; height: 720px')}>
      <Conversation label="Talk" dock={<Composer label="Message" onSend={nothing} />}>
        {lines(before)}
        {around ? <div>{message}</div> : message}
        {lines(after)}
      </Conversation>
    </div>
  );
}

const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const message = (): HTMLElement => find('#held');
const menu = (): HTMLElement => find('#held .nd-message-actions');
const rows = (): HTMLElement[] => [...menu().querySelectorAll<HTMLElement>('.nd-button')];
/** How a row of the menu looks. */
const lookOf = (name: string): { backgroundColor: string; color: string; mark: boolean } => {
  const button = page.getByRole('button', { name }).element();
  const { backgroundColor, color } = getComputedStyle(button);
  const mark = getComputedStyle(button, '::before');
  return { backgroundColor, color, mark: mark.content !== 'none' && mark.borderBottomWidth !== '0px' };
};
const box = (element: Element): DOMRect => element.getBoundingClientRect();

/** A conversation opens at its end. The person scrolls to the message. */
async function show(talk: ReactElement, top = 0): Promise<void> {
  await render(talk);
  await new Promise((done) => setTimeout(done, 300));
  find('.nd-conversation-view').scrollTop = top;
  await new Promise((done) => setTimeout(done, 200));
}

/** A long press with a finger. The result is where it was. */
async function press(at = 12): Promise<{ x: number; y: number }> {
  const card = find('#held .nd-message-body');
  const { left, top } = box(card);
  const point = { x: left + 20, y: Math.max(top, box(find('.nd-conversation-view')).top) + at };
  const send = (type: string): void => {
    card.dispatchEvent(
      new PointerEvent(type, {
        pointerType: 'touch',
        bubbles: true,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  };
  send('pointerdown');
  await expect.poll(() => message().dataset['ndHeld']).toBeDefined();
  send('pointerup');
  // The browser sends the click of this finger too. It must do nothing.
  document
    .elementFromPoint(point.x, point.y)
    ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
  expect(message().dataset['ndHeld']).toBeDefined();
  return point;
}

/** The menu is complete in what a person sees of the conversation, and all of its text is in the menu. */
function expectComplete(bottom = box(find('.nd-conversation-view')).bottom): void {
  const own = box(menu());
  const view = box(find('.nd-conversation-view'));
  expect(own.left).toBeGreaterThanOrEqual(view.left + 15.5);
  expect(own.right).toBeLessThanOrEqual(view.right - 15.5);
  expect(own.top).toBeGreaterThanOrEqual(view.top + 7.5);
  expect(own.bottom).toBeLessThanOrEqual(bottom - 7.5);
  expect(own.width).toBeGreaterThanOrEqual(160);
  expect(menu().scrollWidth).toBeLessThanOrEqual(menu().clientWidth);
  for (const row of rows()) {
    // A name outside of its button would make the content wider than the button.
    expect(row.scrollWidth, row.ariaLabel ?? '').toBeLessThanOrEqual(row.clientWidth);
    expect(row.scrollHeight, row.ariaLabel ?? '').toBeLessThanOrEqual(row.clientHeight + 1);
    expect(box(row).left).toBeGreaterThanOrEqual(own.left);
    expect(box(row).right).toBeLessThanOrEqual(own.right);
  }
}

/** Each row takes a press in 44 x 44 px, and nothing of its neighbor lies there. */
function expectAreas(): void {
  for (const row of rows()) {
    const { left, top, width, height } = box(row);
    const [x, y] = [left + width / 2, top + height / 2];
    for (const [stepX, stepY] of [
      [0, 0],
      [-21, -21],
      [21, -21],
      [-21, 21],
      [21, 21],
    ] as const)
      expect(document.elementFromPoint(x + stepX, y + stepY)?.closest('button'), row.ariaLabel ?? '').toBe(
        row,
      );
  }
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(390, 740);
});
afterEach(async () => {
  document.documentElement.removeAttribute('dir');
  await page.viewport(1000, 700);
});

const cases: [string, TalkProps, string][] = [
  ['a card with the full width', {}, 'below'],
  ['a short card', { text: 'Yes' }, 'below'],
  ['an answer', { from: 'assistant', text: <p>Hopper pays late.</p> }, 'below'],
  ['the last message', { before: 16, after: 0 }, 'above'],
  ['an answer at the end', { before: 16, after: 0, from: 'assistant', text: <p>Late.</p> }, 'above'],
  ['a message in a part of the application', { around: true }, 'below'],
];

describe.each(['ltr', 'rtl'])('the menu of a held message, %s', (direction) => {
  test.each(cases)('is complete, at the side of %s', async (_, props, held) => {
    document.documentElement.dir = direction;
    await show(<Talk {...props} />, props.after === 0 ? 99_999 : 0);
    const { top } = box(message());
    await press();
    expect(message().dataset['ndHeld']).toBe(held);
    expect(box(message()).top).toBe(top);
    expectComplete();
    expectAreas();
    const [own, card] = [box(menu()), box(find('#held .nd-message-body'))];
    // It does not cover the words.
    if (held === 'below') expect(own.top).toBeGreaterThanOrEqual(card.bottom);
    else expect(own.bottom).toBeLessThanOrEqual(card.top);
    const atRight = (props.from === 'assistant') === (direction === 'rtl');
    if (atRight) expect(own.right).toBeCloseTo(Math.min(card.right, 374), 0);
    else expect(own.left).toBeCloseTo(Math.max(card.left, 16), 0);
  });

  test('stands at the finger if the message is higher than the window', async () => {
    document.documentElement.dir = direction;
    const text = Array.from({ length: 60 }, (_, at) => <p key={at}>Line {at}</p>);
    await show(<Talk before={0} after={3} text={text} />, 500);
    const { top } = box(message());
    const { y } = await press(40);
    expect(box(message()).top).toBe(top);
    expectComplete();
    expect(box(menu()).top).toBeCloseTo(y + 8, 0);
  });
});

const values = (element: Element): string[] => {
  const { backgroundColor, borderRadius, boxShadow, paddingTop, borderTopWidth, fontSize } =
    getComputedStyle(element);
  return [backgroundColor, borderRadius, boxShadow, paddingTop, borderTopWidth, fontSize];
};

const letters = (element: Element): string[] => {
  const { color, fontSize, fontWeight, lineHeight, paddingLeft, borderRadius } = getComputedStyle(element);
  return [color, fontSize, fontWeight, lineHeight, paddingLeft, borderRadius];
};

const small = (element: Element, part?: string): string[] => {
  const { color, fontSize, lineHeight } = getComputedStyle(element, part);
  return [color, fontSize, lineHeight];
};

test.each(['paper', 'transit'])('is as a Menu on a touch screen: %s', async (look) => {
  setLook(look, 'light');
  const screen = await render(
    <Menu defaultOpen trigger={<button type="button">Open</button>}>
      <MenuItem icon={<EditIcon />}>Edit</MenuItem>
      <MenuItem icon={<CloseIcon />} disabled reason={reason}>
        Go back
      </MenuItem>
    </Menu>,
  );
  await expect.element(page.getByRole('menu')).toBeVisible();
  const items = [...document.querySelectorAll('.nd-menu-item')];
  const wanted = [
    values(find('.nd-menu')),
    ...items.map(letters),
    small(find('.nd-menu-reason')),
    getComputedStyle(find('.nd-menu-item')).columnGap,
  ];
  await screen.unmount();
  await show(<Talk />);
  await press();
  const [edit, back] = [2, 4].map((at) => rows()[at]);
  if (!edit || !back) throw new Error('No rows');
  expect([
    values(menu()),
    letters(edit),
    letters(back),
    small(back, '::before'),
    getComputedStyle(edit).columnGap,
  ]).toEqual(wanted);
});

test.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
])(
  'a chosen opinion has a check mark, no ground, and the color of the other names: %s %s',
  async (look, scheme) => {
    setLook(look, scheme);
    // The ground of a pressed button fades out, and WebKit gives the color of the middle of it.
    movement('0s');
    onTestFinished(() => movement(''));
    await render(
      <Message
        id="held"
        from="assistant"
        actionsPlace="over"
        actions={<MessageActions copy="a" value="good" onValueChange={nothing} />}
      >
        {words}
      </Message>,
    );
    find('#held').setAttribute('data-nd-held', 'below');
    // The ground and the color change in a short movement.
    await expect
      .poll(() => lookOf('Bad answer'))
      .toMatchObject({ backgroundColor: 'rgba(0, 0, 0, 0)', mark: false });
    await expect.poll(() => lookOf('Good answer')).toEqual({ ...lookOf('Bad answer'), mark: true });
    await expectNoFaults();
  },
);

test('a long name takes more lines, a reason stands below its name, and the time is a low line at the end', async () => {
  await show(<Talk />);
  await press();
  const [copy, , , more, off] = rows();
  if (!copy || !more || !off) throw new Error('No rows');
  expect(box(copy).height).toBe(44);
  expect(box(more).height).toBeGreaterThan(box(copy).height);
  // The name has its complete row, and the reason is one line below it.
  expect(getComputedStyle(off, '::before').content).toContain(reason);
  expect(box(off).height).toBeGreaterThan(55);
  const time = box(find('#held time'));
  expect(time.height).toBeLessThan(32);
  expect(time.top).toBeGreaterThanOrEqual(Math.max(...rows().map((row) => box(row).bottom)) - 0.5);
  await expectNoFaults();
});

test('the keyboard of the phone makes the view smaller, and the menu stays in it', async () => {
  await show(<Talk before={3} />);
  const visual = window.visualViewport;
  if (!visual) throw new Error('No visual viewport');
  onTestFinished(() => {
    Reflect.deleteProperty(visual, 'height');
  });
  await press();
  expect(message().dataset['ndHeld']).toBe('below');
  Object.defineProperty(visual, 'height', { value: 400, configurable: true });
  visual.dispatchEvent(new Event('resize'));
  expectComplete(400);
  // With less room than it needs, it scrolls in itself.
  Object.defineProperty(visual, 'height', { value: 200, configurable: true });
  visual.dispatchEvent(new Event('resize'));
  expect(box(menu()).height).toBeLessThanOrEqual(200);
  expect(menu().scrollHeight).toBeGreaterThan(menu().clientHeight);
});

const isHeld = (): boolean => message().dataset['ndHeld'] !== undefined;

describe('the menu closes', () => {
  test('after an action, but not after one that is off', async () => {
    const act = vi.fn<() => void>();
    await show(<Talk act={act} />);
    await press();
    const off = page.getByRole('button', { name: 'Go back to here' });
    await expect.element(off).toHaveAccessibleDescription(reason);
    await off.click({ force: true });
    expect(act).not.toHaveBeenCalled();
    expect(isHeld()).toBe(true);
    await page.getByRole('button', { name: 'Edit' }).click();
    expect(act).toHaveBeenCalledOnce();
    expect(isHeld()).toBe(false);
    // Nothing of it stays at the message.
    expect(menu().getAttribute('style') ?? '').toBe('');
  });

  test('with Escape, a press outside and a scroll', async () => {
    await show(<Talk before={3} after={30} />);
    const view = find('.nd-conversation-view');
    for (const act of [
      () => userEvent.keyboard('{Escape}'),
      () => userEvent.click(find('.nd-message')),
      () => Promise.resolve((view.scrollTop += 40)),
    ]) {
      await press();
      expect(isHeld()).toBe(true);
      await act();
      await expect.poll(isHeld).toBe(false);
    }
  });

  test('after an item in the menu of one of its buttons, and not before', async () => {
    const item = vi.fn<() => void>();
    await show(<Talk item={item} />);
    await press();
    await page.getByRole('button', { name: 'More' }).click();
    await expect.element(page.getByRole('menuitem', { name: 'One' })).toBeVisible();
    expect(isHeld()).toBe(true);
    await page.getByRole('menuitem', { name: 'One' }).click();
    expect(item).toHaveBeenCalledOnce();
    await expect.poll(isHeld).toBe(false);
  });
});

test.runIf(server.browser === 'chromium')('nothing of it is in a message that nobody holds', async () => {
  await show(<Talk />);
  expect(document.querySelectorAll('[data-nd-held], [data-nd-holds]')).toHaveLength(0);
  expect(getComputedStyle(find('#held [data-nd-reason]'), '::before').content).toBe('none');
  expect(menu().getAttribute('style')).toBeNull();
});

test('closes after a copy without the clipboard of the browser, and nothing of its frame stays', async () => {
  // A page without a secure address has none. The icon changes in the same press, so it is not in the page any more.
  const spy = vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('No clipboard'));
  onTestFinished(() => spy.mockRestore());
  await show(<Talk />);
  await press();
  await page.getByRole('button', { name: 'Copy' }).click();
  await expect.poll(isHeld).toBe(false);
  await userEvent.hover(document.documentElement, { position: { x: 5, y: 735 } });
  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
  expect(getComputedStyle(menu()).visibility).toBe('hidden');
});

const wider = (): number => document.documentElement.scrollWidth - innerWidth;

describe.each(['ltr', 'rtl'])('many buttons never make the page wider, %s', (direction) => {
  test.each([
    ['user', 5],
    ['user', 12],
    ['assistant', 5],
    ['assistant', 12],
  ] as const)('a message of the %s with %i', async (from, count) => {
    document.documentElement.dir = direction;
    await render(
      <div ref={(element) => element?.setAttribute('style', 'padding: 16px 16px 600px')}>
        <Message
          id="held"
          from={from}
          actionsPlace="over"
          actions={
            <MessageActions copy="a">
              {Array.from({ length: count - 1 }, (_, at) => (
                <IconButton key={at} label={`Action ${String(at)}`}>
                  <EditIcon />
                </IconButton>
              ))}
            </MessageActions>
          }
        >
          Yes
        </Message>
      </div>,
    );
    expect(wider()).toBeLessThanOrEqual(0);
    const card = find('#held .nd-message-body');
    const { left, top } = box(card);
    card.dispatchEvent(
      new PointerEvent('pointerdown', {
        pointerType: 'touch',
        bubbles: true,
        clientX: left + 9,
        clientY: top + 9,
      }),
    );
    await expect.poll(isHeld).toBe(true);
    expect(wider()).toBeLessThanOrEqual(0);
    const own = box(menu());
    expect(own.left).toBeGreaterThanOrEqual(15.5);
    expect(own.right).toBeLessThanOrEqual(374.5);
    await userEvent.keyboard('{Escape}');
    expect(isHeld()).toBe(false);
    expect(wider()).toBeLessThanOrEqual(0);
  });
});
