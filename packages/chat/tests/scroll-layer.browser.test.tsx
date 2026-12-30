import type { ReactElement } from 'react';
import { expect, test } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Composer, Conversation, Message, MessageActions, MessageRail } from '../src/index.ts';
import { setLook } from './setup.ts';
import './story.css';

const nothing = (): void => undefined;
const talk = (count: number): ReactElement => (
  <div className="box">
    <Conversation label="Talk" dock={<Composer label="Message" onSend={nothing} />}>
      {Array.from({ length: count }, (_, at) => (
        <Message key={at} from={at % 2 ? 'assistant' : 'user'}>
          <p>Message {at}</p>
        </Message>
      ))}
    </Conversation>
  </div>
);
const box = (selector: string): DOMRect => {
  const part = document.querySelector(selector);
  if (!part) throw new Error(`No ${selector}`);
  return part.getBoundingClientRect();
};
const middle = (one: DOMRect): number => (one.left + one.right) / 2;

/** The space at both sides of the list, and how far the text is from the middle of the field. */
const places = (): number[] => {
  const [view, list, field] = ['.nd-conversation-view', '.nd-conversation-list', '.nd-composer'].map(box);
  if (!view || !list || !field) return [];
  return [list.left - view.left, view.right - list.right, middle(list) - middle(field)];
};

test('the bar takes the same room at both sides, and nothing moves when the talk gets long', async () => {
  // A bar with a width of its own, as on Windows and Linux. The browser of the test hides its bars.
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(
    '.nd-conversation-view { scrollbar-width: auto; scrollbar-color: auto } .nd-conversation-view::-webkit-scrollbar { width: 11px }',
  );
  document.adoptedStyleSheets.push(sheet);
  setLook('paper', 'light');
  for (const width of [390, 900]) {
    await page.viewport(width, 700);
    const screen = await render(talk(1));
    const short = places();
    expect(Math.abs((short[0] ?? 0) - (short[1] ?? 9))).toBeLessThan(0.6);
    expect(Math.abs(short[2] ?? 9)).toBeLessThan(0.6);
    await screen.rerender(talk(60));
    const view = document.querySelector('.nd-conversation-view');
    expect(view && view.scrollHeight > view.clientHeight).toBe(true);
    expect(places()).toEqual(short);
    await screen.unmount();
  }
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
});

test.runIf(server.browser === 'chromium')('a long talk has a layer of its own that scrolls', async () => {
  await page.viewport(900, 700);
  await render(talk(60));
  const session = cdp();
  let all: { layerId: string; backendNodeId?: number }[] = [];
  const hear = ({ layers }: { layers?: typeof all }): void => {
    if (layers) all = layers;
  };
  session.on('LayerTree.layerTreeDidChange', hear);
  await session.send('LayerTree.enable');
  document.querySelector('.nd-conversation-view')?.scrollBy(0, -40);
  await expect
    .poll(async () => {
      const reasons = await Promise.all(
        all.map(({ layerId }) =>
          session.send('LayerTree.compositingReasons', { layerId }).catch(() => undefined),
        ),
      );
      return JSON.stringify(reasons);
    })
    .toContain('OverflowScrolling');
  await session.send('LayerTree.disable');
  session.off('LayerTree.layerTreeDidChange', hear);
});

const containers = (): string[] =>
  [...document.querySelectorAll('.nd-conversation, .nd-conversation *')]
    .filter((one) => getComputedStyle(one).containerType !== 'normal')
    .map((one) => one.className);

// The style of what is in a container can depend on its size. So for each change in it, the browser does the layout first,
// and then the style again. In a long conversation, this was a third of the style passes of a scroll.
test('a conversation has no container around its messages', async () => {
  await page.viewport(1200, 700);
  const own = Array.from({ length: 20 }, (_, at) => ({
    id: `own${String(at)}`,
    text: `Question ${String(at)}`,
  }));
  await render(
    <div className="box">
      <Conversation label="Talk" rail={<MessageRail messages={own} />}>
        {own.flatMap(({ id, text }) => [
          <Message key={id} id={id} from="user" actions={<MessageActions copy="A" />} actionsPlace="over">
            {text}
          </Message>,
          <Message
            key={`${id}-answer`}
            from="assistant"
            actions={<MessageActions copy="B" />}
            actionsPlace="over"
          >
            {'Some words. '.repeat(200)}
          </Message>,
        ])}
      </Conversation>
    </div>,
  );
  await userEvent.unhover(document.body);
  const place = document.querySelector('.nd-message-rail-place');
  // The rail has its larger marks here, also without a container.
  await expect.element(page.getByRole('slider')).toBeVisible();
  expect(place?.hasAttribute('data-nd-wide')).toBe(true);
  expect(containers()).toEqual([]);
  const view = document.querySelector('.nd-conversation-view');
  // A word that comes in still does not change a width outside.
  expect(view && getComputedStyle(view).contain).toBe('inline-size');
  // The buttons beside a card need the width of their message, and only while they show.
  await userEvent.hover(page.getByText('Question 19'));
  await expect.poll(containers).toEqual(['nd-message nd-chat nd']);
  await page.viewport(800, 700);
  await expect.poll(() => place?.hasAttribute('data-nd-wide')).toBe(false);
});
