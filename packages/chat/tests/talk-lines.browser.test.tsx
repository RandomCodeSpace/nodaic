import { SystemIcon, CopyIcon } from '@nodaic/ui';
import { createRef, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { markdownWith } from '../src/markdown.ts';
import {
  Conversation,
  type ConversationControl,
  type Entry,
  type IncomingEntry,
  type UserEntry,
} from '../src/next.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

const Box = ({ children }: { children: ReactNode }): ReactElement => (
  <div className="talk-box">{children}</div>
);
const byId = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-id="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const textOf = (id: string): HTMLElement => {
  const found = byId(id).querySelector<HTMLElement>('.nd-more-box');
  if (!found) throw new Error(`No text in ${id}`);
  return found;
};
const buttonOf = (id: string): string | undefined =>
  byId(id).querySelector<HTMLElement>('.nd-more .nd-button')?.textContent;
const pressMore = (id: string): void => byId(id).querySelector<HTMLElement>('.nd-more .nd-button')?.click();
const lines = (id: string): number => {
  const { lineHeight } = getComputedStyle(textOf(id).querySelector('.nd-prose') ?? textOf(id));
  // The room above and below is for the line of the focus.
  const room = 2 * Number.parseFloat(getComputedStyle(textOf(id)).paddingTop);
  return (textOf(id).getBoundingClientRect().height - room) / Number.parseFloat(lineHeight);
};
const userFormat = markdownWith({ lineBreaks: true });
const long = 'Move the preview to its own port, and have the links of the docs checked. '.repeat(8);
const user = (id: string, text: string, more?: Partial<UserEntry>): Entry => ({
  kind: 'user',
  id,
  text,
  ...more,
});
const answers = (count: number): Entry[] =>
  Array.from({ length: count }, (_, at) => ({
    kind: 'answer',
    id: `answer ${String(at)}`,
    text: 'These are the words of an answer.\n\nThey have a second paragraph.',
  }));
const incoming = (more?: Partial<IncomingEntry>): IncomingEntry => ({
  kind: 'incoming',
  id: 'in',
  sender: { name: 'Write the docs', icon: <SystemIcon />, opens: true },
  text: 'Which port does it use now?',
  time: new Date(2027, 0, 1, 15, 36),
  ...more,
});

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('an exact number of lines', () => {
  test('cuts the messages of the person, and all blocks of one are one text', async () => {
    await render(
      <Conversation
        entries={[
          user('long', long),
          user('short', 'Yes.'),
          user('two', 'One\n\nTwo'),
          user('three', 'One\n\nTwo\n\nThree'),
          user('list', '- a\n- b\n- c\n- d'),
        ]}
        userFormat={userFormat}
        messageLines={2}
      />,
      { wrapper: Box },
    );
    await expect.poll(() => buttonOf('long')).toBe('Show more');
    expect(lines('long')).toBeCloseTo(2, 1);
    // The browser shows the "…" only if it counts the lines of this element.
    const cut = textOf('long').firstElementChild ?? document.body;
    expect(getComputedStyle(cut).webkitLineClamp).toBe('2');
    expect(getComputedStyle(cut).display).not.toBe('block');
    expect(buttonOf('short')).toBeUndefined();
    expect(buttonOf('two')).toBeUndefined();
    expect(buttonOf('three')).toBe('Show more');
    expect(buttonOf('list')).toBe('Show more');
    pressMore('long');
    await expect.poll(() => buttonOf('long')).toBe('Show less');
    expect(lines('long')).toBeGreaterThan(3);
    pressMore('long');
    await expect.poll(() => lines('long')).toBeCloseTo(2, 1);
    await expectNoFaults();
  });

  test('a message stays open while it is out of the page, and at the next visit', async () => {
    const control = createRef<ConversationControl>();
    const write = vi.fn();
    const talk = [user('long', long), ...answers(200)];
    const part = (
      <Conversation
        entries={talk}
        messageLines={2}
        control={control}
        memory={{ name: 'lines', read: () => undefined, write }}
      />
    );
    const screen = await render(part, { wrapper: Box });
    control.current?.goTo('long');
    await expect.poll(() => buttonOf('long')).toBe('Show more');
    pressMore('long');
    await expect.poll(() => buttonOf('long')).toBe('Show less');
    expect(write).toHaveBeenLastCalledWith({ long: true });
    control.current?.toEnd();
    await expect.poll(() => document.querySelector('[data-id="long"]')).toBeNull();
    control.current?.goTo('long');
    await expect.poll(() => buttonOf('long')).toBe('Show less');
    await screen.unmount();
    await render(part, { wrapper: Box });
    control.current?.goTo('long');
    await expect.poll(() => buttonOf('long')).toBe('Show less');
  });

  test('the application opens one, and the focus on a link in the hidden part too', async () => {
    const control = createRef<ConversationControl>();
    const onOpenChange = vi.fn();
    await render(
      <Conversation
        entries={[user('a', long), user('b', `${long} [the plan](https://example.com)`)]}
        userFormat={userFormat}
        messageLines={2}
        control={control}
        onOpenChange={onOpenChange}
      />,
      { wrapper: Box },
    );
    await expect.poll(() => buttonOf('a')).toBe('Show more');
    control.current?.open('a');
    await expect.poll(() => buttonOf('a')).toBe('Show less');
    byId('b').querySelector('a')?.focus();
    await expect.poll(() => buttonOf('b')).toBe('Show less');
    expect(onOpenChange.mock.calls.map(([entry]) => entry.id)).toEqual(['a', 'b']);
  });

  test('the search opens the message with the hit, and only for a hit that is hidden', async () => {
    const control = createRef<ConversationControl>();
    await render(
      <Conversation
        entries={[
          user('a', `First words. ${long} Last words.`),
          ...answers(60),
          user('b', `${long} The end.`),
        ]}
        messageLines={2}
        control={control}
      />,
      { wrapper: Box },
    );
    await expect.poll(() => buttonOf('b')).toBe('Show more');
    // The message is not in the page yet.
    expect(control.current?.find('first words').count).toBe(1);
    await expect.poll(() => buttonOf('a')).toBe('Show more');
    expect(control.current?.find('last words').count).toBe(1);
    await expect.poll(() => buttonOf('a')).toBe('Show less');
    expect(control.current?.find('the end').count).toBe(1);
    await expect.poll(() => buttonOf('b')).toBe('Show less');
    control.current?.find('');
    control.current?.goTo('a');
    // It was open only for the search, and the last place stays.
    await expect.poll(() => buttonOf('a')).toBe('Show more');
  });

  test('the button for the rest that the page does not have comes after the lines are open', async () => {
    const onAction = vi.fn();
    const rest = page.getByRole('button', { name: 'Show all' });
    const screen = await render(
      <Conversation entries={[user('a', long, { shortened: true })]} messageLines={2} onAction={onAction} />,
      { wrapper: Box },
    );
    await expect.poll(() => buttonOf('a')).toBe('Show more');
    await expect.element(rest).not.toBeInTheDocument();
    pressMore('a');
    await rest.click();
    expect(onAction).toHaveBeenCalledExactlyOnceWith(
      'showAll',
      expect.objectContaining({ id: 'a' }),
      expect.anything(),
    );
    // A very long text has only its start in the page, and still one button.
    await screen.rerender(
      <Conversation
        entries={[user('log', 'a line of a log\n'.repeat(900))]}
        messageLines={30}
        onAction={onAction}
      />,
    );
    await expect.poll(() => buttonOf('log')).toBe('Show more');
    await expect.element(rest).not.toBeInTheDocument();
    pressMore('log');
    await expect.poll(() => byId('log').textContent.match(/a line/g)?.length).toBe(900);
  });

  test('the guessed heights are near the real ones', async () => {
    const control = createRef<ConversationControl>();
    const talk = Array.from({ length: 300 }, (_, at) => user(`m${String(at)}`, at % 2 ? long : 'Yes.'));
    await render(<Conversation entries={talk} messageLines={2} control={control} />, { wrapper: Box });
    const view = document.querySelector('.nd-conversation-view');
    await expect.poll(() => buttonOf('m299')).toBe('Show more');
    const real =
      (byId('m299').getBoundingClientRect().height + byId('m298').getBoundingClientRect().height) * 150;
    expect((view?.scrollHeight ?? 0) / real).toBeGreaterThan(0.9);
    expect((view?.scrollHeight ?? 0) / real).toBeLessThan(1.1);
  });
});

describe('a message of a different sender', () => {
  test('has the sender in its first line and the time at its end, and a screen reader says who wrote it', async () => {
    const onAction = vi.fn();
    await render(
      <Conversation
        entries={[user('own', 'Hello'), incoming({ detail: 'waits' })]}
        messageLines={2}
        userFormat={userFormat}
        onAction={onAction}
        actions={() => [{ value: 'copy', label: 'Copy', icon: <CopyIcon /> }]}
      />,
      { wrapper: Box },
    );
    const message = page.getByRole('article', { name: 'Message from Write the docs' });
    await expect.element(message).toBeVisible();
    expect(lines('in')).toBeCloseTo(1, 1);
    expect(message.element().textContent).toMatch(
      /^Write the docs Which port does it use now\?\s.*36.* · waits/,
    );
    const ground = (id: string): string =>
      getComputedStyle(byId(id).querySelector('.nd-talk-card') ?? byId(id)).backgroundColor;
    expect(ground('in')).not.toBe(ground('own'));
    await message.getByRole('button', { name: 'Write the docs', exact: true }).click();
    expect(onAction).toHaveBeenCalledExactlyOnceWith('sender', expect.objectContaining({ id: 'in' }), {
      target: byId('in').querySelector('.nd-link'),
    });
    await expectNoFaults();
  });

  test('has the same lines, and its time stands beside the button', async () => {
    await render(
      <Conversation
        entries={[
          incoming({ text: `${long}\n\nA second paragraph.`, state: 'failed', note: 'Not delivered' }),
        ]}
        messageLines={2}
        userFormat={userFormat}
      />,
      { wrapper: Box },
    );
    await expect.poll(() => buttonOf('in')).toBe('Show more');
    expect(lines('in')).toBeCloseTo(2, 1);
    const [time, button] = ['time', '.nd-more .nd-button'].map((part) =>
      byId('in').querySelector(part)?.getBoundingClientRect(),
    );
    expect(time?.left).toBeGreaterThan(button?.right ?? Infinity);
    await expect.element(page.getByText('Not delivered')).toBeVisible();
  });

  test('is a link with an address, and only a text if nobody can open it', async () => {
    await render(
      <Conversation
        entries={[
          incoming({ sender: { name: 'Docs', href: '/docs' } }),
          incoming({ id: 'plain', sender: { name: 'A service' }, time: undefined }),
        ]}
      />,
      { wrapper: Box },
    );
    await expect.element(page.getByRole('link', { name: 'Docs' })).toHaveAttribute('href', '/docs');
    expect(byId('plain').querySelector('a, button')).toBeNull();
    expect(byId('plain').getBoundingClientRect().height).toBeLessThan(70);
  });
});

const Wait = (): ReactElement => <p>Loading the message</p>;
const list = (from: number): Entry[] =>
  Array.from({ length: 60 }, (_, at) => user(`m${String(from + at)}`, `Message ${String(from + at)}`));

describe('a place that is not loaded yet', () => {
  test('`over` hides the list, does not scroll, and the list goes to the place below it', async () => {
    const control = createRef<ConversationControl>();
    const part = (entries: Entry[], waits: boolean): ReactElement => (
      <Conversation
        entries={entries}
        control={control}
        over={waits ? <Wait /> : undefined}
        dock={<button type="button">Field</button>}
      />
    );
    const screen = await render(part(list(100), false), { wrapper: Box });
    const view = document.querySelector<HTMLElement>('.nd-conversation-view');
    const field = page.getByRole('button', { name: 'Field' });
    field.element().focus();
    await screen.rerender(part(list(100), true));
    await expect.element(page.getByText('Loading the message')).toBeVisible();
    const box = view?.getBoundingClientRect();
    const middle = document.elementFromPoint((box?.left ?? 0) + 200, (box?.top ?? 0) + 200);
    expect(middle?.closest('.nd-conversation-over')).not.toBeNull();
    expect(view?.inert).toBe(true);
    expect(document.activeElement).toBe(field.element());
    await screen.rerender(part([...list(0), ...list(100)], true));
    expect(control.current?.goTo('m20', { to: 'start' })).toBe(true);
    await screen.rerender(part([...list(0), ...list(100)], false));
    await expect.element(page.getByText('Loading the message')).not.toBeInTheDocument();
    await expect.element(page.getByText('Message 20', { exact: true })).toBeInViewport();
    expect(view?.inert).toBe(false);
    expect(document.activeElement).toBe(field.element());
  });
});
