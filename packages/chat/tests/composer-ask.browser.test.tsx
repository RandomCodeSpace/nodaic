import { Button } from '@nodaic/ui';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { ReactElement } from 'react';
import { finger } from '../../ui/tests/finger.ts';
import { Composer, type ComposerAsk, type ComposerLive, type ComposerProps } from '../src/index.ts';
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

const waits: ComposerLive = { state: 'Permission', text: 'Run a command', time: '3m', tone: 'attention' };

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
