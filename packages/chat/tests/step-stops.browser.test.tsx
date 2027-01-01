import { Link } from '@nodaic/ui';
import { beforeEach, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { ReactElement } from 'react';
import { Composer, Step, StepList } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

beforeEach(() => setLook('paper', 'light'));

const list = (count = 4): ReactElement => (
  <StepList>
    {Array.from({ length: count }, (_, at) =>
      at === 1 ? (
        <Step
          key={at}
          title="Step 1"
          steps={[
            <Step key="a" title="Inner a" detail="More" />,
            <Step key="b" title="Inner b" detail="More" />,
          ]}
        />
      ) : at === 2 ? (
        <Step key={at} title="Step 2" control={<Link href="#file">a link</Link>} detail="More" />
      ) : (
        <Step key={at} title={`Step ${String(at)}`} detail={<Step title="Own" detail="More" />} />
      ),
    )}
  </StepList>
);
/** The name of a step, without the word for its state. */
const nameOf = (one: Element | null): string => one?.textContent.replace(/\s*Done.*/, '').trim() ?? '';
const now = (): string => nameOf(document.activeElement);
const stops = (): string[] =>
  [...document.querySelectorAll<HTMLElement>('.nd-work-list button')]
    .filter((one) => one.tabIndex >= 0)
    .map(nameOf);

test('a list is one stop of the Tab key, and the arrow keys go from step to step', async () => {
  const screen = await render(list());
  expect(stops()).toEqual(['Step 0']);
  await userEvent.keyboard('{Tab}');
  expect(now()).toBe('Step 0');
  await userEvent.keyboard('{ArrowDown}{Enter}{ArrowDown}');
  expect(now()).toBe('Inner a');
  await userEvent.keyboard('{End}');
  expect(now()).toBe('Step 3');
  await userEvent.keyboard('{ArrowDown}');
  expect(now()).toBe('Step 3');
  expect(stops()).toEqual(['Step 3']);
  // What is in a step has its own keys.
  await userEvent.keyboard('{Enter}{Tab}');
  expect(now()).toBe('Own');
  await userEvent.keyboard('{ArrowUp}');
  expect(now()).toBe('Own');
  await expectNoFaults();
  // The stop goes away with its step.
  await screen.rerender(list(3));
  expect(stops()).toEqual(['Step 0']);
});

const field = (count: number): ReactElement => (
  <Composer onSend={() => undefined} live={{ state: 'Working', detail: list(count), defaultOpen: true }} />
);

test('above a message field, the last step is the stop, because it is in view', async () => {
  const screen = await render(field(40));
  await expect.poll(stops).toEqual(['Step 39']);
  await screen.rerender(field(41));
  await expect.poll(stops).toEqual(['Step 40']);
  page
    .getByRole('button', { name: /^Step 40/ })
    .element()
    .focus();
  await userEvent.keyboard('{ArrowUp}');
  expect(now()).toBe('Step 39');
  await screen.rerender(field(42));
  expect(stops()).toEqual(['Step 39']);
});
