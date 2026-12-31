import { useState, type ReactElement } from 'react';
import { beforeAll, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { watchClicks } from '../src/components/press-guard.ts';
import { onlyOwnPointer } from './own-pointer.ts';

const pressed = vi.fn<(name: string) => void>();

/** The first button goes away with its press, and the second one takes its place. */
function Two({ stays = false }: { stays?: boolean }): ReactElement {
  const [there, setThere] = useState(true);
  return (
    <>
      {there ? (
        <p>
          <button
            type="button"
            onClick={() => {
              pressed('Allow');
              if (!stays) setThere(false);
            }}
          >
            Allow
          </button>
        </p>
      ) : null}
      <p>
        <button
          type="button"
          onClick={() => pressed('Delete')}
          onDoubleClick={() => pressed('Delete, two times')}
        >
          Delete
        </button>
      </p>
    </>
  );
}

const button = (name: string): HTMLElement | SVGElement => page.getByRole('button', { name }).element();
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));

beforeAll(() => watchClicks());

// The time is a real one, and a slow computer can need more of it between the two clicks.
test('a second click does not press the button that came under the pointer', { retry: 3 }, async () => {
  pressed.mockClear();
  await render(<Two />);
  const { x, y } = button('Allow').getBoundingClientRect();
  const body = document.body.getBoundingClientRect();
  const position = { x: x - body.x + 8, y: y - body.y + 8 };
  await userEvent.click(document.body, { position });
  await userEvent.click(document.body, { position });
  expect(pressed.mock.calls).toEqual([['Allow']]);
  // After a moment, the person sees what is there.
  await wait(800);
  await userEvent.click(document.body, { position });
  expect(pressed.mock.calls).toEqual([['Allow'], ['Delete']]);
});

test(
  'a double click gives the button that came neither the focus nor its second click',
  { retry: 3 },
  async () => {
    pressed.mockClear();
    await render(<Two />);
    await wait(800);
    await userEvent.dblClick(button('Allow'));
    expect(pressed.mock.calls).toEqual([['Allow']]);
    expect(document.activeElement).not.toBe(button('Delete'));
  },
);

test('a key, a different place and a button that stays work at once', async () => {
  pressed.mockClear();
  await render(<Two stays />);
  // The pointer still rests at the place of the last test, and the first button is new there.
  await wait(800);
  await userEvent.click(button('Allow'));
  await userEvent.click(button('Delete'));
  await userEvent.click(button('Allow'));
  await userEvent.click(button('Allow'));
  button('Delete').focus();
  await userEvent.keyboard('{Enter}');
  expect(pressed.mock.calls.flat()).toEqual(['Allow', 'Delete', 'Allow', 'Allow', 'Delete']);
});

test('a person who typed something sees what is there', async () => {
  pressed.mockClear();
  await render(<Two />);
  await wait(800);
  await userEvent.click(button('Allow'));
  await userEvent.keyboard('a');
  await userEvent.click(button('Delete'));
  expect(pressed.mock.calls.flat()).toEqual(['Allow', 'Delete']);
});

/** A click of a pointer at a moment, on the button with this name. */
function click(name: string, time: number, pointerType: string, away = 0): void {
  const { x, y } = button('Allow').getBoundingClientRect();
  const event = new PointerEvent('click', {
    bubbles: true,
    cancelable: true,
    detail: 1,
    pointerType,
    clientX: x + 8 + away,
    clientY: y + 8,
  });
  Object.defineProperty(event, 'timeStamp', { value: time });
  button(name).dispatchEvent(event);
}

/** Two buttons, one after the other at the same place. */
function One({ name }: { name: string }): ReactElement {
  return (
    <button key={name} type="button" aria-label="Allow" onClick={() => pressed(name)}>
      Button
    </button>
  );
}

test.each([
  ['a mouse at rest', 'mouse', 4, 600, ['one']],
  ['a mouse that moved to it', 'mouse', 6, 600, ['one', 'two']],
  ['a second tap at once', 'touch', 20, 600, ['one']],
  ['a later tap on the same place', 'touch', 20, 800, ['one', 'two']],
])('%s', async (_, pointerType, away, after, calls) => {
  pressed.mockClear();
  onlyOwnPointer('mouseover');
  // A turn of the wheel ends the time of the last test.
  document.dispatchEvent(new Event('wheel'));
  const screen = await render(<One name="one" />);
  const start = performance.now();
  click('Allow', start, pointerType);
  await screen.rerender(<One name="two" />);
  const { x, y } = button('Allow').getBoundingClientRect();
  // A browser sends this for a finger only at the next press.
  button('Allow').dispatchEvent(
    new MouseEvent('mouseover', { bubbles: true, clientX: x + 8 + away, clientY: y + 8 }),
  );
  click('Allow', start + after, pointerType, away);
  expect(pressed.mock.calls.flat()).toEqual(calls);
});
