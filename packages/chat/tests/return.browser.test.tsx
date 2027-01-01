// An application that keeps its last pages: each one is in an `Activity`, and its box leaves the page while nobody sees it.
import * as React from 'react';
import { StrictMode, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, CodeFiles, Rows } from '@nodaic/ui';
import { canHide, Kept as KeptInPage, pressOnce, takers } from '../../ui/tests/focus-return.tsx';
import { Composer, ConversationList } from '../src/index.ts';
import { Conversation, type Entry } from '../src/next.ts';
import { parts as all } from './parts.tsx';
import { setLook } from './setup.ts';
import './story.css';

const { Activity }: Partial<typeof React> = { ...React };

/** When the box comes back into the page: after the effects of all that is in it, or before the application draws. */
type Order = 'after' | 'before';

/** Usually the box is in the page while its content shows. An application can also put it back before that. */
function Kept({
  shown,
  order = 'after',
  isThere = shown || order === 'before',
  children,
}: {
  shown: boolean;
  order?: Order;
  isThere?: boolean;
  children: ReactNode;
}): ReactElement {
  const [box] = useState(() => {
    const element = document.createElement('div');
    element.className = 'box';
    return element;
  });
  const place = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (isThere) place.current?.append(box);
    else box.remove();
  }, [isThere, box]);
  if (!Activity) throw new Error('No Activity');
  return (
    <div ref={place} data-place="">
      <Activity mode={shown ? 'visible' : 'hidden'}>{createPortal(children, box)}</Activity>
    </div>
  );
}
/** Draws the page as an application does that takes the box itself out of the page, and puts it back. */
async function flip(shown: boolean, order: Order, draw: () => PromiseLike<void>): Promise<void> {
  if (order === 'after') {
    await draw();
    return;
  }
  const [place] = document.querySelectorAll('[data-place]');
  const box = place?.firstElementChild ?? away;
  if (shown && box) place?.append(box);
  await draw();
  if (shown) return;
  away = box;
  box?.remove();
}
let away: Element | null | undefined;
const pictures = async (count: number): Promise<void> => {
  for (let at = 0; at < count; at += 1) await new Promise(requestAnimationFrame);
};

const nothing = (): void => undefined;
const talk = (count: number): Entry[] =>
  Array.from({ length: count }, (_, at): Entry[] => [
    { kind: 'user', id: `u${String(at)}`, text: `Question ${String(at)}` },
    {
      kind: 'step',
      id: `s${String(at)}`,
      action: 'Read',
      subject: 'a.ts',
      took: 1200,
      opens: true,
    },
    { kind: 'answer', id: `a${String(at)}`, text: `Answer ${String(at)}\n\n${'Some words. '.repeat(30)}` },
  ]).flat();
const words = (): string => 'The words of the file';
const conversation = (count: number): ReactElement => <Conversation entries={talk(count)} detail={words} />;
const rows = (count: number): ReactElement => (
  <Rows
    label="Rows"
    rows={Array.from({ length: count }, (_, at) => ({ id: `r${String(at)}`, title: `Row ${String(at)}` }))}
  />
);
const files = (count: number): ReactElement => (
  <CodeFiles
    label="Files"
    files={Array.from({ length: count }, (_, at) => ({
      path: `file-${String(at)}.ts`,
      status: 'changed',
      hunks: [
        {
          oldStart: 1,
          newStart: 1,
          lines: Array.from(
            { length: 30 },
            (__, line) => ({ kind: 'context', text: `line ${String(line)}` }) as const,
          ),
        },
      ],
    }))}
  />
);

const chats = (): ReactElement => (
  <ConversationList
    items={[{ id: 'a', title: 'Build' }]}
    onSelect={nothing}
    onAction={nothing}
    actions={[{ value: 'rename', label: 'Rename' }]}
  />
);

const find = (selector: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found;
};
/** All words in view, with their places: the picture that a person sees */
const seen = (view: HTMLElement): string[] => {
  const { top, bottom } = view.getBoundingClientRect();
  return [...view.querySelectorAll('p, button, code, span')].flatMap((element) => {
    const box = element.getBoundingClientRect();
    return box.height > 0 && box.bottom > top && box.top < bottom
      ? [`${String(Math.round(box.top))} ${element.textContent}`]
      : [];
  });
};

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
});

describe.skipIf(!Activity)('a kept page that comes back', () => {
  const parts: [string, string, number, (count: number) => ReactElement][] = [
    ['Conversation', '.nd-conversation-view', 1, conversation],
    ['Rows', '.nd-items', 1, rows],
    ['CodeFiles', '.nd-listing', 1, files],
  ];
  const orders: Order[] = ['after', 'before'];
  test.each(
    orders.flatMap((order) =>
      parts.map(([name, selector, most, part]) => [name, selector, most, part, order] as const),
    ),
  )(
    'has the same picture at once, and React does not draw it again and again: %s, box %5$s',
    async (_, selector, most, part, order) => {
      let draws = 0;
      const count = (): void => {
        draws += 1;
      };
      const content = part(90);
      const kept = (shown: boolean): ReactElement => (
        <StrictMode>
          <Kept shown={shown} order={order}>
            <React.Profiler id="part" onRender={count}>
              {content}
            </React.Profiler>
          </Kept>
        </StrictMode>
      );
      const screen = await render(kept(true));
      await pictures(4);
      const view = find(selector);
      view.scrollTop = 1500;
      await expect.poll(() => seen(view).length).toBeGreaterThan(3);
      // The rest after a scroll
      await new Promise((done) => setTimeout(done, 400));
      const [top, before] = [view.scrollTop, seen(view)];
      expect(top).toBeGreaterThan(1000);
      await flip(false, order, () => screen.rerender(kept(false)));
      await pictures(3);
      expect(document.querySelector(selector)).toBeNull();
      draws = 0;
      await flip(true, order, () => screen.rerender(kept(true)));
      // The first picture
      await pictures(2);
      expect(find(selector)).toBe(view);
      expect(view.scrollTop).toBe(top);
      expect(seen(view)).toEqual(before);
      await pictures(6);
      expect(seen(view)).toEqual(before);
      // Only the drawing of the application itself
      expect(draws).toBeLessThanOrEqual(most);
    },
  );

  // Some of these places have few items above them in the page, so the return needs more of them first.
  test.each(
    orders.flatMap((order) => [undefined, `kept ${order}`].map((memory) => [order, memory] as const)),
  )('a conversation has the same place at each return, box %s, memory %s', async (order, memory) => {
    const content = <Conversation entries={talk(60)} memory={memory} />;
    const kept = (shown: boolean): ReactElement => (
      <Kept shown={shown} order={order}>
        {content}
      </Kept>
    );
    const screen = await render(kept(true));
    await pictures(4);
    const view = find('.nd-conversation-view');
    for (const top of [1200, 2300, 3000, 3700, 5100, 6400]) {
      view.scrollTop = top;
      await new Promise((done) => setTimeout(done, 300));
      const before = seen(view);
      await flip(false, order, () => screen.rerender(kept(false)));
      await pictures(2);
      await flip(true, order, () => screen.rerender(kept(true)));
      await pictures(1);
      expect(seen(view), `at ${String(top)}`).toEqual(before);
      await pictures(4);
      expect(seen(view), `later, at ${String(top)}`).toEqual(before);
    }
  });

  test.each(orders)(
    'a conversation at its end is at its new end, and an open step stays open, box %s',
    async (order) => {
      const keptTalk = (shown: boolean, count: number): ReactElement => (
        <Kept shown={shown} order={order}>
          {conversation(count)}
        </Kept>
      );
      const screen = await render(keptTalk(true, 30));
      const view = find('.nd-conversation-view');
      const toGo = (): number => view.scrollHeight - view.clientHeight - view.scrollTop;
      await expect.poll(() => view.scrollTop > 0 && toGo() < 2).toBe(true);
      await screen.getByRole('button', { name: /Read/ }).last().click();
      await expect.element(screen.getByText('The words of the file')).toBeVisible();
      await flip(false, order, () => screen.rerender(keptTalk(false, 30)));
      await pictures(3);
      await screen.rerender(keptTalk(false, 31));
      await flip(true, order, () => screen.rerender(keptTalk(true, 31)));
      await pictures(2);
      expect(toGo()).toBeLessThan(2);
      expect(seen(view).some((each) => each.includes('Answer 30'))).toBe(true);
      await expect.element(screen.getByText('The words of the file')).toBeInTheDocument();
    },
  );

  const answers = { yes: <Button>This one</Button>, no: <Button>No</Button> };
  const question = (): ReactElement => (
    <Composer onSend={nothing} ask={{ id: 'a', question: 'Which one?', ...answers }} />
  );
  const used: [string, (count: number) => ReactElement, string][] = [
    ['Conversation', conversation, '.nd-talk-steps button'],
    ['Rows', rows, '.nd-items-press'],
    ['CodeFiles', files, '.nd-listing button'],
    ['Composer', question, '.nd-composer-yes button'],
    ['ConversationList', chats, '.nd-chats-more'],
  ];
  describe.each([false, true])('its box is there before its content: %s', (isFirst) => {
    test.each(used)('takes no focus, also if the person was in it: %s', async (_, part, control) => {
      const kept = (shown: boolean, count: number, isThere = shown): ReactElement => (
        <Kept shown={shown} isThere={isThere}>
          {part(count)}
        </Kept>
      );
      const screen = await render(kept(true, 5));
      await pictures(4);
      const controls = document.querySelectorAll<HTMLElement>(control);
      const last = controls[controls.length - 1];
      last?.focus();
      expect(document.activeElement).toBe(last);
      if (last?.getAttribute('aria-haspopup') === 'menu') {
        last.click();
        await expect.poll(() => document.activeElement?.getAttribute('role')).toBe('menuitem');
      }
      await screen.rerender(kept(false, 5));
      await pictures(3);
      expect(document.activeElement).toBe(document.body);
      // What had the focus goes away in the meantime.
      await screen.rerender(kept(false, 4, isFirst));
      await screen.rerender(kept(true, 4));
      await pictures(6);
      expect(document.activeElement).toBe(document.body);
    });
  });
});

test.runIf(canHide)(
  'no part takes the focus when it shows again',
  async () => {
    await pressOnce();
    expect(await takers(all)).toEqual([]);
  },
  120_000,
);

test.runIf(canHide)('no part that a person uses takes the focus when it shows again', async () => {
  await pressOnce();
  const focused: string[] = [];
  const see = (): void => void focused.push(document.activeElement?.textContent ?? '');
  const found = await takers(
    {
      'a question': (
        <Composer
          onSend={nothing}
          ask={{ id: 'a', question: 'Which one?', yes: <Button>This one</Button>, no: <Button>No</Button> }}
        />
      ),
      'the menu of a conversation': (
        <ConversationList
          items={[{ id: 'a', title: 'Build' }]}
          onSelect={nothing}
          onAction={nothing}
          actions={[{ value: 'rename', label: 'Rename' }]}
        />
      ),
    },
    {
      'a question': async () => {
        page.getByRole('button', { name: 'This one' }).element().focus();
        await pictures(1);
        see();
      },
      'the menu of a conversation': async () => {
        await userEvent.click(find('.nd-chats-more'));
        await expect.element(page.getByRole('menuitem', { name: 'Rename' })).toHaveFocus();
        see();
      },
    },
  );
  expect(focused).toEqual(['This one', 'Rename']);
  expect(found).toEqual([]);
});

const covered = (over: boolean, shown = true): ReactElement => (
  <KeptInPage hidden={!shown}>
    <Conversation
      entries={talk(3)}
      detail={words}
      over={over ? <button type="button">First file</button> : undefined}
    />
  </KeptInPage>
);

test.runIf(canHide)('a view over the conversation takes the focus only when it opens', async () => {
  const screen = await render(covered(false));
  await pictures(4);
  find('.nd-conversation-view').focus();
  await screen.rerender(covered(true));
  expect(document.activeElement).toBe(find('.nd-conversation-over'));
  await screen.rerender(covered(true, false));
  await expect.poll(() => document.activeElement).toBe(document.body);
  await screen.rerender(covered(true));
  await pictures(3);
  expect(document.activeElement).toBe(document.body);
});
