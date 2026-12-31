import { useState, type ReactElement } from 'react';
import { beforeAll, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { watchClicks } from '../src/components/press-guard.ts';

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
        <button type="button" onClick={() => pressed('Delete')}>
          Delete
        </button>
      </p>
    </>
  );
}

const button = (name: string): HTMLElement | SVGElement => page.getByRole('button', { name }).element();
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));

beforeAll(() => watchClicks());

test('a second click does not press the button that came under the pointer', async () => {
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
