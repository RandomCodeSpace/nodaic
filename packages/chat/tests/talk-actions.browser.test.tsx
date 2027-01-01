import { CopyIcon, type ItemAction } from '@nodaic/ui';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation } from '../src/components/talk.tsx';
import type { Entry } from '../src/components/talk-entries.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

const copy: ItemAction = { value: 'copy', label: 'Copy', icon: <CopyIcon />, inRow: true };
const words = 'The first worker claims all messages before the second one gets a turn. ';
const entries: Entry[] = [
  { kind: 'user', id: 'user', text: 'Correct the queue' },
  { kind: 'user', id: 'program', text: 'The check is red', label: 'Message of the check' },
  { kind: 'answer', id: 'before', text: `I look at it first. ${words}` },
  { kind: 'step', id: 'step', action: 'Read', subject: 'queue.go' },
  { kind: 'line', id: 'line', text: 'The connection was away' },
  { kind: 'own', id: 'own', height: 60 },
  { kind: 'asked', id: 'asked', question: 'Push it?', answer: 'Yes' },
  { kind: 'answer', id: 'last', text: `It is ready. ${words}` },
  { kind: 'turn', id: 'turn', took: 12_000, opens: true },
];
const onlyUser = ({ id }: { id: string }): ItemAction[] => (id === 'user' ? [copy] : []);
const own = (): ReactElement => <p>A card of the application</p>;
const seen = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-nd-row="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
/** The entries with buttons, in their order */
const places = (): string =>
  [...document.querySelectorAll('.nd-row-tools')]
    .map((one) => one.closest('[data-nd-row]')?.getAttribute('data-nd-row'))
    .join(' ');
const moreOf = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`.nd-row-tools > button[data-nd-menu$=" ${id}"]`);
/** The toolbar is in its entry a moment before its buttons are drawn. */
const pressMore = async (id: string): Promise<void> => {
  await expect.poll(() => moreOf(id)).not.toBeNull();
  await userEvent.click(moreOf(id) ?? document.body);
};
/** The entry of the turn has the complete answer in it, and the buttons are in its line. */
const lineOfTurn = (): Element => seen('turn').querySelector('.nd-talk-turn') ?? document.body;
/** The entry that has the toolbar, and the names of its buttons. */
const tools = (): string => {
  const place = document.querySelector('.nd-row-tools');
  const names = [...(place?.querySelectorAll('button') ?? [])].map((one) => one.getAttribute('aria-label'));
  return `${place?.closest('[data-nd-row]')?.getAttribute('data-nd-row') ?? 'none'}: ${names.join(', ')}`;
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 900);
});

describe('the actions of a conversation from data', () => {
  test('come to each kind of entry, and nothing moves', async () => {
    const onAction = vi.fn();
    await render(<Conversation entries={entries} own={own} actions={() => [copy]} onAction={onAction} />, {
      wrapper: Box,
    });
    await expect.element(page.getByText('A card of the application')).toBeVisible();
    const list = document.querySelector('.nd-talk-list');
    const { height } = list?.getBoundingClientRect() ?? {};
    for (const id of ['user', 'program', 'before', 'step', 'line', 'own', 'asked']) {
      await userEvent.hover(seen(id));
      await expect.poll(tools).toBe(`${id}: Copy, More actions`);
      expect(list?.getBoundingClientRect().height, id).toBe(height);
      await page.getByRole('button', { name: 'Copy', exact: true }).click();
      expect(onAction).toHaveBeenLastCalledWith('copy', expect.objectContaining({ id }), expect.anything());
    }
    // The last answer has the buttons in the line of its turn.
    await userEvent.hover(page.getByText(/^It is ready\./));
    await expect.poll(tools).toBe('turn: Copy, More actions');
    await expectNoFaults();
  });

  test('without actions, an entry has no menu and no button', async () => {
    const screen = await render(<Conversation entries={entries} own={own} actions={onlyUser} />, {
      wrapper: Box,
    });
    await expect.element(page.getByText('A card of the application')).toBeVisible();
    expect(document.querySelectorAll('.nd-talk-more')).toHaveLength(1);
    expect(document.querySelectorAll('[data-nd-area]')).toHaveLength(1);
    // The same entries can get actions later, and the text of an answer keeps its element.
    const text = page.getByText(/^I look at it first\./).element();
    await screen.rerender(<Conversation entries={entries} own={own} actions={() => [copy]} />);
    // The turn opens, so its own button is the way to its actions.
    expect(document.querySelectorAll('.nd-talk-more')).toHaveLength(7);
    expect(page.getByText(/^I look at it first\./).element()).toBe(text);
  });

  test('a screen reader hears what each button is for', async () => {
    await render(<Conversation entries={entries} own={own} actions={() => [copy]} detail={() => 'Lines'} />, {
      wrapper: Box,
    });
    await expect.element(page.getByText('A card of the application')).toBeVisible();
    const names = [...document.querySelectorAll('.nd-talk-more')].map((one) =>
      one.getAttribute('aria-label'),
    );
    expect(names).toEqual([
      'Message actions',
      'Actions for Message of the check',
      'Message actions',
      'Actions for Read queue.go',
      'Actions for The connection was away',
      'Actions',
      'Actions for Push it?',
    ]);
    await expect.element(page.getByRole('button', { name: /^12s ?, details of this turn$/ })).toBeVisible();
    await expect.element(page.getByRole('article', { name: 'Message of the check' })).toBeVisible();
    await expect.element(page.getByRole('article', { name: 'Your message' })).toBeVisible();
  });

  test.each(['user', 'step', 'line', 'turn'])(
    'the menu of the toolbar gives the focus back with the keyboard: %s',
    async (id) => {
      const run = vi.fn();
      const screen = await render(
        <Conversation
          entries={entries}
          own={own}
          actions={() => [copy]}
          onAction={run}
          detail={() => 'Lines'}
        />,
        { wrapper: Box },
      );
      await expect.element(page.getByText('A card of the application')).toBeVisible();
      // The pointer is on a different entry, so only the keyboard holds the toolbar.
      await userEvent.hover(seen(id === 'user' ? 'step' : 'user'));
      const start = seen(id).querySelector<HTMLElement>(id === 'turn' ? '.nd-talk-open' : '.nd-talk-more');
      await userEvent.keyboard('{Tab}');
      start?.focus();
      await expect.poll(tools).toBe(`${id}: Copy, More actions`);
      const more = page.getByRole('button', { name: 'More actions', exact: true });
      for (let at = 0; at < 3 && document.activeElement !== more.element(); at += 1)
        await userEvent.keyboard('{Tab}');
      await expect.element(more).toHaveFocus();
      for (const key of ['{Escape}', '{Enter}']) {
        await userEvent.keyboard('{Enter}');
        await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
        expect(tools()).toBe(`${id}: Copy, More actions`);
        await userEvent.keyboard(key);
        await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
        await expect.element(more).toHaveFocus();
      }
      expect(run).toHaveBeenLastCalledWith('copy', expect.objectContaining({ id }), expect.anything());
      // The entry goes away while its menu is open. The focus stays in the list.
      await userEvent.keyboard('{Enter}');
      await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toHaveFocus();
      await screen.rerender(
        <Conversation entries={entries.filter((one) => one.id !== id)} own={own} actions={() => [copy]} />,
      );
      await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
      expect(document.querySelector('.nd-conversation-view')?.contains(document.activeElement)).toBe(true);
    },
  );

  describe('after Escape in the menu of an entry', () => {
    beforeEach(async () => {
      await render(
        <>
          <Conversation entries={entries} own={own} actions={() => [copy]} />
          <button type="button">Outside</button>
        </>,
        { wrapper: Box },
      );
      await expect.element(page.getByText('A card of the application')).toBeVisible();
      await userEvent.hover(lineOfTurn());
      await expect.poll(places).toBe('turn');
      await pressMore('turn');
      await expect.element(page.getByRole('menu')).toBeVisible();
      await userEvent.keyboard('{Escape}');
      await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
      expect(document.activeElement).toBe(moreOf('turn'));
    });

    test('the entry under the pointer has its buttons, and the one with the focus keeps its own', async () => {
      for (const id of ['user', 'step']) {
        await userEvent.hover(seen(id));
        await expect.poll(places).toBe(`${id} turn`);
        expect(document.activeElement).toBe(moreOf('turn'));
      }
      // Back at the entry with the focus, there is only one.
      await userEvent.hover(lineOfTurn());
      await expect.poll(places).toBe('turn');
      await userEvent.hover(seen('user'));
      await expect.poll(places).toBe('user turn');
      // The focus goes away, and its buttons too.
      page.getByRole('button', { name: 'Outside' }).element().focus();
      await expect.poll(places).toBe('user');
    });

    test('a press on the buttons of a different entry takes the focus there', async () => {
      await userEvent.hover(seen('step'));
      await expect.poll(places).toBe('step turn');
      await pressMore('step');
      await expect.element(page.getByRole('menu')).toBeVisible();
      expect(places()).toBe('step');
      await userEvent.keyboard('{Escape}');
      await expect.poll(() => document.activeElement).toBe(moreOf('step'));
      await userEvent.hover(lineOfTurn());
      await expect.poll(places).toBe('step turn');
    });
  });

  test('the menu of an entry has the name of its button', async () => {
    await render(<Conversation entries={entries} own={own} actions={() => [copy]} />, { wrapper: Box });
    await expect.element(page.getByText('A card of the application')).toBeVisible();
    await userEvent.click(page.getByText('The connection was away'), { button: 'right' });
    await expect
      .element(page.getByRole('menu', { name: 'Actions for The connection was away' }))
      .toBeVisible();
  });

  test('a finger that stays opens the menu without an event of the browser for it, but not while it selects', async () => {
    await render(<Conversation entries={entries} own={own} actions={() => [copy]} />, { wrapper: Box });
    const text = page.getByText('Correct the queue');
    await expect.element(text).toBeVisible();
    const touch = async (): Promise<void> => {
      const { left, top } = text.element().getBoundingClientRect();
      const finger = {
        pointerType: 'touch',
        isPrimary: true,
        bubbles: true,
        clientX: left + 9,
        clientY: top + 9,
      };
      text.element().dispatchEvent(new PointerEvent('pointerdown', finger));
      await new Promise((done) => void setTimeout(done, 650));
      text.element().dispatchEvent(new PointerEvent('pointerup', finger));
    };
    getSelection()?.selectAllChildren(text.element());
    await touch();
    expect(document.querySelector('[role=menu]')).toBeNull();
    getSelection()?.removeAllRanges();
    await touch();
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toBeVisible();
  });

  test('on a touch screen, a long press opens the menu of words between steps', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      real(query === '(pointer: coarse)' ? 'all' : query),
    );
    await render(<Conversation entries={entries} own={own} actions={() => [copy]} />, { wrapper: Box });
    await expect.element(page.getByText('A card of the application')).toBeVisible();
    await userEvent.click(page.getByText(/^I look at it first\./), { button: 'right' });
    await expect.element(page.getByRole('menuitem', { name: 'Copy' })).toBeVisible();
  });
});
