import { CopyIcon } from '@nodaic/ui';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation } from '../src/components/talk.tsx';
import type { Entry, StepEntry } from '../src/components/talk-entries.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

const actions = (): [{ value: string; label: string; icon: ReactElement; inRow: true }] => [
  { value: 'copy', label: 'Copy', icon: <CopyIcon />, inRow: true },
];
const steps: StepEntry[] = Array.from({ length: 300 }, (_, at) => ({
  kind: 'step',
  id: `s${String(at)}`,
  action: 'Read',
  subject: `file-${String(at)}.ts`,
  file: true,
  // The third one has no button of its own.
  ...(at === 2 ? {} : { opens: true, subjectOpens: true }),
}));
const talk: Entry[] = [
  { kind: 'user', id: 'first', text: 'A question' },
  { kind: 'turn', id: 'turn', text: 'Ready', open: true, steps },
  { kind: 'user', id: 'last', text: 'The last question' },
];
const key = (name: string): Promise<void> => userEvent.keyboard(`{${name}}`);
/** The entry with the focus, and the name of the control. */
const at = (): string => {
  const { activeElement: one } = document;
  const name = one?.getAttribute('aria-label') ?? one?.textContent ?? '';
  return `${one?.closest('[data-id]')?.getAttribute('data-id') ?? 'none'}: ${name.trim()}`;
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('the keyboard in a conversation', () => {
  test('a list of steps is one stop, and the arrow keys go from line to line', async () => {
    await render(<Conversation entries={talk} actions={actions} detail={() => 'Lines'} memory="keys" />, {
      wrapper: Box,
    });
    const view = page.getByRole('region', { name: 'Conversation' });
    view.element().scrollTop = 0;
    await expect.poll(() => document.querySelector('[data-id="first"]')).not.toBeNull();
    await new Promise((done) => void setTimeout(done, 400));
    await expectNoFaults();
    await userEvent.click(page.getByText('A question'));
    await userEvent.tab();
    // The invisible way to the toolbar is no stop of its own.
    expect(at()).toBe('first: Copy');
    await userEvent.tab();
    expect(at()).toBe('first: More actions');
    await userEvent.tab();
    expect(at()).toContain('turn: Ready');
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    expect(at()).toBe('s0: Read file-0.ts');
    await key('ArrowDown');
    expect(at()).toBe('s1: Read file-1.ts');
    await key('ArrowRight');
    expect(at()).toBe('s1: file-1.ts');
    await key('ArrowRight');
    expect(at()).toBe('s1: Copy');
    await key('ArrowDown');
    // Its toolbar has the only buttons of this line.
    await expect.poll(at).toBe('s2: Copy');
    await key('ArrowDown');
    expect(at()).toBe('s3: Read file-3.ts');
    await key('ArrowUp');
    await expect.poll(at).toBe('s2: Copy');
    await userEvent.tab({ shift: true });
    expect(at()).toBe('turn: Ready');
    for (let times = 0; times < 3; times += 1) await userEvent.tab();
    // The list knows its line.
    await expect.poll(at).toBe('s2: Copy');
    await key('End');
    await expect.poll(at).toBe('s299: Read file-299.ts');
    await key('Home');
    await expect.poll(at).toBe('s0: Read file-0.ts');
    expect(document.querySelectorAll('[data-nd-stop][tabindex="0"]').length).toBe(1);
  });

  test('the focus never goes to the start of the page', async () => {
    const onAction = vi.fn();
    const few: Entry[] = [
      { kind: 'user', id: 'a', text: 'One', fix: { value: 'again', label: 'Send again' } },
      { kind: 'turn', id: 't', text: 'Ready', open: true, steps: steps.slice(0, 30) },
      { kind: 'user', id: 'b', text: 'Two', fix: { value: 'again', label: 'Send it again' } },
    ];
    const screen = await render(<Conversation entries={few} onAction={onAction} />, { wrapper: Box });
    const show = (entries: Entry[]): Promise<void> =>
      screen.rerender(<Conversation entries={entries} onAction={onAction} />);
    // The button goes away, and its message stays.
    await page.getByRole('button', { name: 'Send it again' }).click();
    await show(few.map((entry) => (entry.id === 'b' ? { kind: 'user', id: 'b', text: 'Two' } : entry)));
    expect(document.activeElement?.getAttribute('data-id')).toBe('b');
    // The end of many steps closes them.
    await page.getByRole('button', { name: 'Show less' }).click();
    expect(at()).toBe('t: Ready');
    // The entry goes away.
    await show(few.filter(({ id }) => id !== 't'));
    expect(at()).toBe('b: Send it again');
  });
});
