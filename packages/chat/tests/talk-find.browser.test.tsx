import { StrictMode, useState, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, type ConversationControl } from '../src/components/talk.tsx';
import type { Entry, StepEntry } from '../src/components/talk-entries.ts';
import type { HistoryState } from '../src/components/talk-plan.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

const step = (id: string, subject: string): StepEntry => ({ kind: 'step', id, action: 'Ran', subject });
/** The word "queue" is in each fifth answer, and in one step of a turn that is closed. */
const talk: Entry[] = Array.from({ length: 200 }, (_, at): Entry[] => {
  const id = `t${String(at)}`;
  return [
    { kind: 'user', id: `${id} user`, text: `Question ${String(at)}` },
    {
      kind: 'answer',
      id: `${id} answer`,
      text: `The words of an answer. ${at % 5 === 0 ? 'The queue is empty.' : 'All is well.'}`,
    },
    {
      kind: 'turn',
      id: `${id} turn`,
      text: 'Done',
      steps: [step(`${id} one`, 'go vet'), step(`${id} two`, at === 101 ? 'go test ./queue' : 'go test')],
    },
  ];
}).flat();

const byId = (id: string): HTMLElement | null => document.querySelector(`[data-id="${id}"]`);
const view = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-conversation-view');
  if (!found) throw new Error('No view');
  return found;
};
const isInView = (element: Element | null): boolean => {
  if (!element) return false;
  const [box, room] = [element.getBoundingClientRect(), view().getBoundingClientRect()];
  return box.top >= room.top && box.bottom <= room.bottom;
};
const topOf = (id: string): number => byId(id)?.getBoundingClientRect().top ?? 0;
const bar = (): DOMRect => document.querySelector('search')?.getBoundingClientRect() ?? new DOMRect();
const field = page.getByRole('textbox', { name: 'Find in this conversation' });
const openFind = (): Promise<void> => userEvent.keyboard('{Control>}f{/Control}');

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('the search of a conversation', () => {
  test('opens with the keys of the browser, counts all places, and goes from one to the next', async () => {
    const onOpenChange = vi.fn();
    await render(<Conversation entries={talk} onOpenChange={onOpenChange} search="keys" />, { wrapper: Box });
    view().focus();
    await openFind();
    await expect.element(field).toHaveFocus();
    await userEvent.keyboard('QUEUE');
    // Nothing comes after the end of the list, so it starts again.
    await expect.element(page.getByText('1 of 41', { exact: true })).toBeVisible();
    await expect.poll(() => isInView(byId('t0 user'))).toBe(true);
    await userEvent.keyboard('{Enter}{Enter}');
    await expect.element(page.getByText('3 of 41')).toBeVisible();
    await userEvent.keyboard('{Shift>}{Enter}{/Shift}');
    await expect.element(page.getByText('2 of 41')).toBeVisible();
    await page.getByRole('button', { name: 'Previous place' }).click();
    await page.getByRole('button', { name: 'Previous place' }).click();
    await expect.element(page.getByText('41 of 41')).toBeVisible();
    await expect.poll(() => isInView(byId('t195 user'))).toBe(true);
    await expectNoFaults();
    await userEvent.keyboard('{Escape}');
    await expect.element(field).not.toBeInTheDocument();
    expect(document.activeElement).toBe(view());
    expect(onOpenChange).not.toHaveBeenCalled();
    if ('highlights' in CSS) expect(CSS.highlights.has('nd-found')).toBe(false);
  });

  test('finds a step in a turn that is closed, and opens the turn', async () => {
    const onOpenChange = vi.fn();
    await render(<Conversation entries={talk} onOpenChange={onOpenChange} search="keys" />, { wrapper: Box });
    view().focus();
    await openFind();
    await userEvent.keyboard('./queue');
    await expect.element(page.getByText('1 of 1')).toBeVisible();
    await expect.poll(() => isInView(byId('t101 two'))).toBe(true);
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ id: 't101 turn' }), true);
    await userEvent.keyboard('?');
    await expect.element(page.getByText('No result')).toBeVisible();
    await expect.element(page.getByRole('button', { name: 'Next place' })).toBeDisabled();
  });

  test('the keys are for the browser in its field, in a different part of the page, and if you do not ask for them', async () => {
    const pressed: boolean[] = [];
    const last = (event: KeyboardEvent): void => {
      if (event.key === 'f') pressed.push(event.defaultPrevented);
      // The search of the browser would take the focus.
      event.preventDefault();
    };
    document.addEventListener('keydown', last);
    const control: { current: ConversationControl | null } = { current: null };
    const screen = await render(
      <>
        <input aria-label="Other" />
        <Conversation entries={talk} control={control} search="keys" />
      </>,
      { wrapper: Box },
    );
    await page.getByRole('textbox', { name: 'Other' }).click();
    await openFind();
    view().focus();
    await openFind();
    await openFind();
    expect(pressed).toEqual([false, true, false]);
    await userEvent.keyboard('{Escape}');
    await screen.rerender(<Conversation entries={talk} control={control} />);
    view().focus();
    await openFind();
    expect(pressed).toEqual([false, true, false, false]);
    await expect.element(field).not.toBeInTheDocument();
    control.current?.openFind();
    await expect.element(field).toHaveFocus();
    document.removeEventListener('keydown', last);
  });

  test('the bar stays in its place, and a list that cannot scroll makes room for it', async () => {
    const two = 'A queue and more words, so that the message is wide enough for the bar above it';
    const short: Entry[] = [
      { kind: 'user', id: 'short', text: two },
      { kind: 'answer', id: 'answer', text: 'One queue' },
    ];
    await render(<Conversation entries={short} width="full" search="keys" />, { wrapper: Box });
    view().focus();
    const before = byId('short')?.getBoundingClientRect().top;
    await openFind();
    const { top, bottom } = bar();
    await field.fill('One queue');
    await expect.element(page.getByText('1 of 1')).toBeVisible();
    // No place is below the bar, so nothing moves.
    expect(byId('short')?.getBoundingClientRect().top).toBe(before);
    await field.fill('more words');
    await expect.poll(() => byId('short')?.getBoundingClientRect().top).toBeGreaterThanOrEqual(bottom);
    expect(bar().top).toBe(top);
    await userEvent.keyboard('{Escape}');
    await expect.poll(() => byId('short')?.getBoundingClientRect().top).toBe(before);
  });

  test('at the start of a long list too, and at the end of the search the text stays', async () => {
    const wide = 'A first word and more words, so that the message is wide enough for the bar above it';
    const long: Entry[] = [{ kind: 'user', id: 'first', text: wide }, ...talk.slice(1)];
    await render(<Conversation entries={long} search="keys" />, { wrapper: Box });
    view().focus();
    await openFind();
    const { top, bottom } = bar();
    await field.fill('above it');
    await expect.poll(() => byId('first')?.getBoundingClientRect().top).toBeGreaterThanOrEqual(bottom);
    expect(bar().top).toBe(top);
    await userEvent.keyboard('{Control>}a{/Control}Question 3{Enter}');
    await expect.element(page.getByText('2 of 11')).toBeVisible();
    await expect.poll(() => isInView(byId('t30 user'))).toBe(true);
    await new Promise((resolve) => setTimeout(resolve, 300));
    const place = byId('t30 user')?.getBoundingClientRect().top ?? 0;
    await userEvent.keyboard('{Escape}');
    expect(Math.abs((byId('t30 user')?.getBoundingClientRect().top ?? 0) - place)).toBeLessThan(1);
  });

  test('loads all parts of the history, and says until then that the count is not complete', async () => {
    const parts = [talk.slice(300, 450), talk.slice(150, 300), talk.slice(0, 150)];
    const waits: (() => void)[] = [];
    const Parts = ({ fails = false }: { fails?: boolean }): ReactElement => {
      const [shown, setShown] = useState(0);
      const [state, setState] = useState<HistoryState>('more');
      const load = (): void => {
        setState('loading');
        waits.push(() => {
          setShown(shown + 1);
          setState(fails ? 'failed' : 'more');
        });
      };
      const entries = [...parts.slice(0, shown).toReversed().flat(), ...talk.slice(450)];
      return (
        <Conversation
          entries={entries}
          older={shown === parts.length ? undefined : { state, onLoad: load }}
          search="keys"
        />
      );
    };
    const next = async (): Promise<void> => {
      await expect.poll(() => waits.length).toBe(1);
      waits.pop()?.();
    };
    const screen = await render(<Parts />, { wrapper: Box });
    view().focus();
    expect(waits).toHaveLength(0);
    await openFind();
    await userEvent.keyboard('queue');
    await expect.element(page.getByText('1 of 10+', { exact: true })).toBeVisible();
    await expect.poll(() => isInView(byId('t150 user'))).toBe(true);
    const before = topOf('t150 user');
    for (const count of ['12 of 21+', '22 of 31+', '32 of 41']) {
      await next();
      await expect.element(page.getByText(count, { exact: true })).toBeVisible();
      // The place of the reader does not move.
      expect(Math.abs(topOf('t150 user') - before)).toBeLessThan(1);
    }
    await expect.poll(() => isInView(byId('t150 user'))).toBe(true);
    await screen.unmount();

    // The word is only in an older part.
    await render(<Parts fails />, { wrapper: Box });
    view().focus();
    await openFind();
    // Only a text starts the load.
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(waits).toHaveLength(0);
    await userEvent.keyboard('Question 120');
    await expect.element(page.getByText('Searching')).toBeVisible();
    await next();
    await expect.element(page.getByText('1 of 1+', { exact: true })).toBeVisible();
    await expect.poll(() => isInView(byId('t120 user'))).toBe(true);
    await userEvent.keyboard('{Control>}a{/Control}Question 2 ');
    await expect.element(page.getByText('Not all loaded')).toBeVisible();
    await expectNoFaults();
    // The count is not the last word, and a person can try again.
    await page.getByRole('button', { name: 'Try again' }).last().click();
    await expect.poll(() => waits.length).toBe(1);
  });

  test('new entries change the count, and the place stays', async () => {
    const screen = await render(<Conversation entries={talk} search="keys" />, { wrapper: Box });
    view().focus();
    await openFind();
    await userEvent.keyboard('queue{Enter}');
    await expect.element(page.getByText('2 of 41')).toBeVisible();
    const more: Entry = { kind: 'answer', id: 'more', text: 'A queue and a queue' };
    await screen.rerender(<Conversation entries={[...talk, more]} search="keys" />);
    await expect.element(page.getByText('2 of 43')).toBeVisible();
  });
});

describe('a jump and a copy', () => {
  test('goes to a step in a turn that is closed, with a light', async () => {
    const control: { current: ConversationControl | null } = { current: null };
    await render(<Conversation entries={talk} control={control} />, { wrapper: Box });
    expect(control.current?.goTo('not there')).toBe(false);
    expect(control.current?.goTo('t20 two', { to: 'middle' })).toBe(true);
    await expect.poll(() => isInView(byId('t20 two'))).toBe(true);
    expect(byId('t20 two')?.hasAttribute('data-nd-flash')).toBe(true);
    control.current?.goTo('t30 user', { light: false });
    await expect.poll(() => isInView(byId('t30 user'))).toBe(true);
    expect(byId('t30 user')?.querySelector('[data-nd-flash]')).toBeNull();
  });

  test('"Select all" and a copy give the words of all entries', async () => {
    await render(<Conversation entries={talk} />, { wrapper: Box });
    const copied: string[] = [];
    const copy = (event: ClipboardEvent): void => {
      copied.push(event.clipboardData?.getData('text/plain') ?? '');
    };
    document.addEventListener('copy', copy);
    view().focus();
    await userEvent.keyboard('{Control>}a{/Control}');
    expect(getSelection()?.toString()).toContain('Question 199');
    await userEvent.keyboard('{Control>}c{/Control}');
    expect(copied).toHaveLength(1);
    expect(copied[0]).toMatch(
      /^Question 0\n\nThe words of an answer\. The queue is empty\.\n\nDone\n\nQuestion 1\n/,
    );
    expect(copied[0]).toContain('Question 199');
    // Then a person selects only some words.
    const words = byId('t199 user')?.querySelector('.nd-typed') ?? view();
    getSelection()?.selectAllChildren(words);
    await userEvent.keyboard('{Control>}c{/Control}');
    // The browser copies them itself.
    expect(copied[1]).toBe('');
    document.removeEventListener('copy', copy);
  });
});
