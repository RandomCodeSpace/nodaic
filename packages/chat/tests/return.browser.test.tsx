// An application that keeps its last pages: each one is in an `Activity`, and its box leaves the page while nobody sees it.
import * as React from 'react';
import { StrictMode, useLayoutEffect, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CodeFiles, Rows } from '@nodaic/ui';
import { Conversation, type Entry } from '../src/next.ts';
import { setLook } from './setup.ts';
import './story.css';

const { Activity }: Partial<typeof React> = { ...React };

/** When the box comes back into the page: after the effects of all that is in it, or before the application draws. */
type Order = 'after' | 'before';

function Kept({
  shown,
  order = 'after',
  children,
}: {
  shown: boolean;
  order?: Order;
  children: ReactNode;
}): ReactElement {
  const [box] = useState(() => {
    const element = document.createElement('div');
    element.className = 'box';
    return element;
  });
  const place = useRef<HTMLDivElement>(null);
  const isIn = shown || order === 'before';
  useLayoutEffect(() => {
    if (isIn) place.current?.append(box);
    else box.remove();
  }, [isIn, box]);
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
});
