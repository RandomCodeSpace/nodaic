import { Button } from '@nodaic/ui';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { ReactElement, ReactNode } from 'react';
import { finger } from '../../ui/tests/finger.ts';
import { Composer, Conversation, type ComposerAsk, type ComposerLive, type ComposerProps } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
/** A new question takes no answer before this. */
const settled = (): Promise<void> => wait(520);
const answer = vi.fn<(which: string) => void>();
const sign = 'This question is new. Press again to answer it.';

const button = (name: string): ReturnType<typeof page.getByRole> => page.getByRole('button', { name });
const field = page.getByRole('textbox', { name: 'Message' });
function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}

const waits = { state: 'Permission', text: 'Run a command', time: '3m', tone: 'attention' } as const;

/** `false`: somebody stopped the key. */
const press = (target: Element, repeat: boolean): boolean =>
  target.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, repeat }),
  );

/** With `fresh`, each question has buttons of its own. */
function Asks({
  of = 'one',
  fresh = false,
  ask,
  ...rest
}: { of?: string; fresh?: boolean; ask?: Partial<ComposerAsk> | null } & Omit<
  Partial<ComposerProps>,
  'ask'
>): ReactElement {
  const key = fresh ? of : 'same';
  return (
    <Composer
      onSend={(text) => answer(`${of}: text ${text}`)}
      live={waits}
      ask={
        ask === null
          ? undefined
          : {
              id: of,
              question: <Button variant="link">Look at {of}</Button>,
              no: (
                <Button key={key} onClick={() => answer(`${of}: no`)}>
                  Deny
                </Button>
              ),
              yes: (
                <Button key={key} variant="primary" onClick={() => answer(`${of}: yes`)}>
                  Allow
                </Button>
              ),
              ...ask,
            }
      }
      {...(rest as object)}
    />
  );
}

beforeEach(async () => {
  answer.mockClear();
  setLook('paper', 'light');
  await page.viewport(900, 600);
});

describe('a press for one question never answers the next one', () => {
  test.each(['the same buttons', 'new buttons'])('with a pointer, %s', async (kind) => {
    const fresh = kind === 'new buttons';
    const screen = await render(<Asks fresh={fresh} />);
    await settled();
    await button('Allow').click();
    expect(answer.mock.calls).toEqual([['one: yes']]);
    await screen.rerender(<Asks of="two" fresh={fresh} />);
    await button('Allow').click();
    expect(answer).toHaveBeenCalledTimes(1);
    // The person sees why, and nothing moved the button.
    await expect.element(page.getByText(sign)).toBeVisible();
    await settled();
    await button('Allow').click();
    expect(answer).toHaveBeenLastCalledWith('two: yes');
    await expect.element(page.getByText(sign)).not.toBeInTheDocument();
    // It goes away with its question too.
    await screen.rerender(<Asks of="three" fresh={fresh} />);
    await button('Deny').click();
    await expect.element(page.getByText(sign)).toBeVisible();
    await screen.rerender(<Asks ask={null} />);
    await expect.element(page.getByText(sign)).not.toBeInTheDocument();
    expect(answer).toHaveBeenCalledTimes(2);
  });

  test.each(['{Enter}', ' '])('with the key "%s"', async (key) => {
    const screen = await render(<Asks />);
    await settled();
    button('Allow').element().focus();
    await userEvent.keyboard(key);
    await screen.rerender(<Asks of="two" />);
    await userEvent.keyboard(key);
    expect(answer.mock.calls).toEqual([['one: yes']]);
    await expect.element(page.getByText(sign)).toBeVisible();
    await settled();
    await userEvent.keyboard(key);
    expect(answer).toHaveBeenLastCalledWith('two: yes');
  });

  test('a key that is held down answers nothing, also much later', async () => {
    const screen = await render(<Asks canSend />);
    await settled();
    // The browser presses the button only if nobody stops the key.
    expect(press(button('Allow').element(), false)).toBe(true);
    expect(press(button('Allow').element(), true)).toBe(false);
    press(field.element(), true);
    expect(answer).not.toHaveBeenCalled();
    press(field.element(), false);
    expect(answer).toHaveBeenCalledExactlyOnceWith('one: text ');
    await screen.unmount();
  });

  test('a press that began before the question came is not for it', async () => {
    const screen = await render(<Asks />);
    await settled();
    const allow = button('Allow').element();
    const send = (type: string, Kind: typeof MouseEvent): void => {
      const { left, top } = allow.getBoundingClientRect();
      const place = { clientX: left + 9, clientY: top + 9, detail: 1 };
      allow.dispatchEvent(new Kind(type, { bubbles: true, cancelable: true, ...place }));
    };
    send('pointerdown', PointerEvent);
    await screen.rerender(<Asks of="two" />);
    await settled();
    send('pointerup', PointerEvent);
    send('click', MouseEvent);
    expect(answer).not.toHaveBeenCalled();
    await expect.element(page.getByText(sign)).toBeVisible();
  });

  test('Enter in the text waits too, and the text stays', async () => {
    const screen = await render(<Asks />);
    await field.click();
    await userEvent.keyboard('the old file');
    await screen.rerender(<Asks of="two" />);
    await userEvent.keyboard('{Enter}');
    expect(answer).not.toHaveBeenCalled();
    await expect.element(field).toHaveValue('the old file');
    await expect.element(page.getByText(sign)).toBeVisible();
    await settled();
    await userEvent.keyboard('{Enter}');
    expect(answer).toHaveBeenLastCalledWith('two: text the old file');
  });

  test.runIf(server.browser === 'chromium')('with a finger', async () => {
    await page.viewport(390, 844);
    await finger(true);
    try {
      const screen = await render(<Asks />);
      await button('Allow').click();
      expect(answer).not.toHaveBeenCalled();
      await expect.element(page.getByText(sign)).toBeVisible();
      await expectNoFaults();
      await settled();
      await button('Allow').click();
      expect(answer).toHaveBeenLastCalledWith('one: yes');
      await screen.unmount();
    } finally {
      await finger(false);
    }
  });
});

describe('the focus stays in the field', () => {
  test('a new button in the same place gets it', async () => {
    const screen = await render(<Asks fresh />);
    button('Allow').element().focus();
    await screen.rerender(<Asks fresh of="two" />);
    await expect.element(button('Allow')).toHaveFocus();
    // It has no such button, or the button is off.
    await screen.rerender(<Asks fresh of="three" ask={{ yes: undefined }} />);
    await expect.element(field).toHaveFocus();
    await screen.rerender(<Asks fresh of="four" />);
    button('Allow').element().focus();
    await screen.rerender(<Asks of="five" ask={{ yes: <Button disabled>Allow</Button> }} />);
    await expect.element(field).toHaveFocus();
  });

  test('a link of the question that goes away gives it to the text', async () => {
    const screen = await render(<Asks ask={{ question: <Button key="1">Look</Button> }} />);
    button('Look').element().focus();
    await screen.rerender(<Asks of="two" ask={{ question: <Button key="2">Look</Button> }} />);
    await expect.element(field).toHaveFocus();
  });

  test('without a text, the field itself has it', async () => {
    const screen = await render(<Asks fresh ask={{ field: false }} />);
    button('Allow').element().focus();
    await screen.rerender(<Asks fresh of="two" ask={{ field: false, yes: undefined }} />);
    expect(document.activeElement).toBe(find('.nd-composer'));
    await userEvent.keyboard('{Tab}');
    expect(find('.nd-composer').contains(document.activeElement)).toBe(true);
    expect(find('.nd-composer').hasAttribute('tabindex')).toBe(false);
  });
});

const lines = Array.from({ length: 60 }, (_, line) => <p key={line}>Line {line} of a long plan</p>);
const answers = {
  note: 'In this session: every cat, chmod, cp, grep, mkdir, printf, rm or sed command',
  no: <Button>Deny</Button>,
  wider: <Button>Allow in this session</Button>,
  yes: <Button variant="primary">Allow once</Button>,
};

/** An element with a height in pixels, and with a line above and some space below. */
const Place = ({ height, children }: { height: number; children: ReactNode }): ReactElement => (
  <div
    data-testid="place"
    ref={(element) => {
      element?.style.setProperty('height', `${String(height)}px`);
      element?.style.setProperty('display', 'flex');
      element?.style.setProperty('flex-direction', 'column');
    }}
  >
    {children}
  </div>
);

/** Each part of the field is in its place, and the parts that scroll still show something. */
function expectAllInPlace(what: string): void {
  const place = find('[data-testid=place]').getBoundingClientRect();
  const form = find('.nd-composer').getBoundingClientRect();
  expect(form.top, `${what}: top`).toBeGreaterThanOrEqual(place.top);
  expect(form.bottom, `${what}: bottom`).toBeLessThanOrEqual(place.bottom + 0.5);
  for (const name of ['no', 'wider', 'yes']) {
    const { bottom } = find(`.nd-composer-${name}`).getBoundingClientRect();
    expect(bottom, `${what}: ${name}`).toBeLessThan(form.bottom);
  }
  for (const part of document.querySelectorAll<HTMLElement>('.nd-live-detail, .nd-composer-above'))
    expect(part.offsetHeight, `${what}: ${part.className}`).toBeGreaterThan(48);
  expect(find('.nd-composer-field').offsetHeight, `${what}: text`).toBeGreaterThan(30);
}

describe('a high question', () => {
  const open: ComposerLive = { ...waits, detail: lines, defaultOpen: true };

  // The window is much higher than the place, so only the place can give the limit.
  test.each([
    ['of a conversation', 390, 460, true],
    ['of a conversation', 900, 420, true],
    ['of a column', 390, 460, false],
    ['of a column', 900, 420, false],
  ] as const)('stays in the place %s, %i x %i', async (_, width, height, talks) => {
    await page.viewport(width, 1000);
    for (const live of [waits, open]) {
      const asks = <Asks live={live} ask={{ question: lines, ...answers }} />;
      const screen = await render(
        <Place height={height}>
          {talks ? <Conversation dock={asks}>{lines}</Conversation> : asks}
        </Place>,
      );
      expectAllInPlace(live === open ? 'with steps' : 'alone');
      await screen.unmount();
    }
  });

  test.each([
    [390, 664],
    [320, 480],
    [900, 600],
  ])('without such a place, stays in the window, %i x %i', async (width, height) => {
    await page.viewport(width, height);
    for (const live of [waits, open]) {
      const screen = await render(<Asks live={live} ask={{ question: lines, ...answers }} />);
      // The page can have some space around the field.
      expect(find('.nd-composer').offsetHeight).toBeLessThan(height - 32);
      await screen.unmount();
    }
  });

  test('a short question and its steps keep their height', async () => {
    await page.viewport(900, 1000);
    const asks = <Asks live={{ ...waits, detail: 'One step', defaultOpen: true }} />;
    const screen = await render(<Place height={800}>{asks}</Place>);
    const inPlace = find('.nd-composer').offsetHeight;
    await screen.rerender(asks);
    expect(find('.nd-composer').offsetHeight).toBe(inPlace);
    expect(inPlace).toBeLessThan(230);
  });
});
