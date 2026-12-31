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

function Kept({ shown, children }: { shown: boolean; children: ReactNode }): ReactElement {
  const [box] = useState(() => {
    const element = document.createElement('div');
    element.className = 'box';
    return element;
  });
  const place = useRef<HTMLDivElement>(null);
  // It runs after the effects of all that is in the box, so they start without a page.
  useLayoutEffect(() => {
    if (shown) place.current?.append(box);
    else box.remove();
  }, [shown, box]);
  if (!Activity) throw new Error('No Activity');
  return (
    <div ref={place}>
      <Activity mode={shown ? 'visible' : 'hidden'}>{createPortal(children, box)}</Activity>
    </div>
  );
}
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

const keptTalk = (shown: boolean, count: number): ReactElement => (
  <Kept shown={shown}>{conversation(count)}</Kept>
);

describe.skipIf(!Activity)('a kept page that comes back', () => {
  const parts: [string, string, number, (count: number) => ReactElement][] = [
    ['Conversation', '.nd-conversation-view', 1, conversation],
    ['Rows', '.nd-items', 1, rows],
    ['CodeFiles', '.nd-listing', 2, files],
  ];
  test.each(parts)(
    'has the same picture at once, and React does not draw it again and again: %s',
    async (_, selector, most, part) => {
      let draws = 0;
      const count = (): void => {
        draws += 1;
      };
      const content = part(90);
      const kept = (shown: boolean): ReactElement => (
        <StrictMode>
          <Kept shown={shown}>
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
      await screen.rerender(kept(false));
      await pictures(3);
      expect(document.querySelector(selector)).toBeNull();
      draws = 0;
      await screen.rerender(kept(true));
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

  test('a conversation at its end is at its new end, and an open step stays open', async () => {
    const screen = await render(keptTalk(true, 30));
    const view = find('.nd-conversation-view');
    const toGo = (): number => view.scrollHeight - view.clientHeight - view.scrollTop;
    await expect.poll(() => view.scrollTop > 0 && toGo() < 2).toBe(true);
    await screen.getByRole('button', { name: /Read/ }).last().click();
    await expect.element(screen.getByText('The words of the file')).toBeVisible();
    await screen.rerender(keptTalk(false, 30));
    await pictures(3);
    await screen.rerender(keptTalk(false, 31));
    await screen.rerender(keptTalk(true, 31));
    await pictures(2);
    expect(toGo()).toBeLessThan(2);
    expect(seen(view).some((each) => each.includes('Answer 30'))).toBe(true);
    await expect.element(screen.getByText('The words of the file')).toBeInTheDocument();
  });
});
