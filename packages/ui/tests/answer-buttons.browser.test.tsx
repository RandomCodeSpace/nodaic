// Answers that a press sends at once, and the mark on one of them.
import { useState, type ReactElement } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  AnswerButtons,
  RadioGroup,
  Recommended,
  Translation,
  type AnswerButtonsProps,
} from '../src/index.ts';
import { expectNoFaultsInAnyLook } from './setup.ts';

const tools = [
  { value: 'pnpm', label: 'pnpm', recommended: true },
  { value: 'npm', label: 'npm' },
  { value: 'yarn', label: 'yarn' },
] as const;
const files: AnswerButtonsProps['options'] = [
  { value: 'keep', label: 'Keep them', detail: 'They need 2 GB.', recommended: true },
  { value: 'remove', label: 'Remove them', warning: 'For ever.', detail: 'There is no copy.' },
];
const tops = (): number[] =>
  [...document.querySelectorAll('.nd-offer')].map((button) => button.getBoundingClientRect().top);

beforeEach(async () => {
  await page.viewport(1000, 800);
});
afterEach(() => {
  document.documentElement.dir = '';
});

describe('the answers', () => {
  test('a press answers, and no arrow key does', async () => {
    const answer = vi.fn();
    const screen = await render(<AnswerButtons aria-label="Which tool?" options={tools} onAnswer={answer} />);
    await expect.element(screen.getByRole('group', { name: 'Which tool?' })).toBeVisible();
    expect(document.querySelector('[aria-pressed], [aria-checked], :checked')).toBeNull();
    await userEvent.tab();
    await userEvent.keyboard('{ArrowRight}{ArrowDown}{Home}{End}');
    expect(answer).not.toHaveBeenCalled();
    await userEvent.tab();
    await userEvent.keyboard('{Enter}');
    expect(answer).toHaveBeenCalledExactlyOnceWith('npm');
    await screen.getByRole('button', { name: 'yarn' }).click();
    expect(answer).toHaveBeenLastCalledWith('yarn');
  });

  test('the second press of a double click does not answer the next question', async () => {
    const answer = vi.fn();
    const screen = await render(<AnswerButtons aria-label="Which tool?" options={tools} onAnswer={answer} />);
    await screen.getByRole('button', { name: 'npm' }).dblClick();
    expect(answer).toHaveBeenCalledExactlyOnceWith('npm');
  });

  test('the one that works keeps the focus, and the others are off', async () => {
    const answer = vi.fn();
    function Asks(): ReactElement {
      const [busy, setBusy] = useState<'pnpm' | 'npm' | 'yarn'>();
      return (
        <AnswerButtons
          aria-label="Which tool?"
          options={tools}
          busy={busy}
          onAnswer={(tool) => {
            answer(tool);
            setBusy(tool);
          }}
        />
      );
    }
    const screen = await render(<Asks />);
    const npm = screen.getByRole('button', { name: 'npm', exact: true });
    await npm.click();
    await expect.element(npm).toHaveAttribute('aria-busy', 'true');
    await expect.element(npm).toHaveFocus();
    expect(npm.element().querySelector('.nd-spinner')).not.toBeNull();
    await expect.element(screen.getByRole('button', { name: 'yarn' })).toBeDisabled();
    await expect.element(screen.getByRole('button', { name: 'pnpm Recommended' })).toBeDisabled();
    await userEvent.keyboard('{Enter}');
    expect(answer).toHaveBeenCalledOnce();
  });

  test('short ones stand in a line, and long ones below each other', async () => {
    const group = { 'aria-label': 'Which?', onAnswer: vi.fn() };
    const screen = await render(<AnswerButtons {...group} options={tools} />);
    expect(new Set(tops()).size).toBe(1);
    await screen.rerender(<AnswerButtons {...group} options={files} />);
    expect(new Set(tops()).size).toBe(2);
    const long = [{ value: 'a', label: 'a'.repeat(37) }, tools[1]];
    await screen.rerender(<AnswerButtons {...group} options={long} />);
    expect(new Set(tops()).size).toBe(2);
    const elements = tools.map(({ value, label }) => ({ value, label: <code>{label}</code> }));
    await screen.rerender(<AnswerButtons {...group} options={elements} />);
    expect(new Set(tops()).size).toBe(1);
    await screen.rerender(<AnswerButtons {...group} options={elements} letters={40} />);
    expect(new Set(tops()).size).toBe(3);
  });

  test.each(['ltr', 'rtl'])('the mark stands complete on the upper edge: %s', async (dir) => {
    document.documentElement.dir = dir;
    await render(<AnswerButtons aria-label="Which tool?" options={tools} onAnswer={vi.fn()} />);
    const mark = document.querySelector('.nd-recommended');
    const words = mark?.querySelector('.nd-recommended-text');
    const [button, own] = [mark?.closest('button')?.getBoundingClientRect(), mark?.getBoundingClientRect()];
    if (!button || !own || !words) throw new Error('No mark');
    expect(Math.abs(own.top + own.height / 2 - button.top)).toBeLessThanOrEqual(1);
    expect(own.left).toBeGreaterThan(button.left);
    expect(own.right).toBeLessThan(button.right);
    expect(words.scrollWidth).toBeLessThanOrEqual(words.clientWidth);
  });

  test('has no fault', async () => {
    await render(
      <>
        <AnswerButtons aria-label="Which tool?" options={tools} onAnswer={vi.fn()} />
        <AnswerButtons aria-label="Which files?" options={files} busy="keep" onAnswer={vi.fn()} />
        <AnswerButtons aria-label="Which ones?" options={files} onAnswer={vi.fn()} />
      </>,
    );
    await expectNoFaultsInAnyLook();
  });
});

describe('the mark', () => {
  test('has a word that can be replaced', async () => {
    const screen = await render(
      <Translation words={{ recommended: 'Empfohlen' }}>
        <Recommended />
        <Recommended>Best for you</Recommended>
      </Translation>,
    );
    await expect.element(screen.getByText('Empfohlen')).toBeVisible();
    await expect.element(screen.getByText('Best for you')).toBeVisible();
  });

  test('does not make the line of a radio button higher', async () => {
    await render(
      <RadioGroup
        aria-label="Which tool?"
        options={[
          {
            value: 'pnpm',
            label: (
              <>
                pnpm <Recommended />
              </>
            ),
          },
          { value: 'npm', label: 'npm' },
        ]}
      />,
    );
    const [first, second] = [...document.querySelectorAll('.nd-choice-text')].map(
      (text) => text.clientHeight,
    );
    expect(first).toBe(second);
  });
});
