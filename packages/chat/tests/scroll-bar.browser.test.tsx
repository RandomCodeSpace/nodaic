import type { ReactElement } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CodeBlock, ScrollArea, Tree } from '@nodaic/ui';
import { Conversation, Message } from '../src/index.ts';
import { setLook } from './setup.ts';
import './story.css';

const old = !CSS.supports('selector(::-webkit-scrollbar)');
const talk = (count: number, first = 0): ReactElement => (
  <div className="box">
    <Conversation label="Talk">
      {Array.from({ length: count }, (_, at) => (
        <Message key={at + first} from={(at + first) % 2 ? 'assistant' : 'user'}>
          <p>Message {at + first}</p>
        </Message>
      ))}
    </Conversation>
  </div>
);
const view = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-conversation-view');
  if (!found) throw new Error('No list');
  return found;
};
const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

interface Mark {
  top: number;
  high: number;
  wide: number;
}

/** What a person sees in the room of the bar: the picture has a different color there. */
async function markOf(part: Element): Promise<Mark | null> {
  const data = await page.elementLocator(part).screenshot({ base64: true, save: false });
  const image = new Image();
  image.src = `data:image/png;base64,${typeof data === 'string' ? data : data.base64}`;
  await image.decode();
  const scale = image.width / part.getBoundingClientRect().width;
  const canvas = new OffscreenCanvas(image.width, image.height);
  const ink = canvas.getContext('2d');
  if (!ink) throw new Error('No canvas');
  ink.drawImage(image, 0, 0);
  const left = Math.round(image.width - 7 * scale);
  // The first pixels can have a line at the edge of the box.
  const { data: dots, width } = ink.getImageData(left, 0, Math.round(6 * scale), image.height);
  const rows = new Map<number, number>();
  const ground = Array.from(dots.subarray(4 * width * 3, 4 * width * 3 + 3));
  for (let at = 0; at < dots.length; at += 4)
    if (ground.reduce((sum, value, side) => sum + Math.abs(value - (dots[at + side] ?? 0)), 0) > 24) {
      const row = Math.floor(at / 4 / width);
      rows.set(row, (rows.get(row) ?? 0) + 1);
    }
  const [top] = rows.keys();
  if (top === undefined) return null;
  return { top: top / scale, high: rows.size / scale, wide: Math.max(...rows.values()) / scale };
}

const goTo = async (part: Element, share: number): Promise<Mark | null> => {
  part.scrollTop = (part.scrollHeight - part.clientHeight) * share;
  await wait(60);
  return markOf(part);
};

afterEach(() => page.viewport(414, 896));

test('both sides of a list have the room of its bar, and no script writes a value that the CSS knows', async () => {
  setLook('paper', 'light');
  await render(talk(24));
  const list = view();
  expect(Number.parseFloat(getComputedStyle(list).paddingInlineStart)).toBe(
    list.offsetWidth - list.clientWidth,
  );
  // Each value here would give all messages their styles again, directly after the first time.
  if (!old) expect(list.parentElement?.getAttribute('style')).toBeNull();
});

describe.skipIf(old)('the bar of a list', () => {
  test.each([
    ['a long talk', 200],
    ['a short talk', 24],
  ])('%s has one small mark that goes the full way and never changes its size', async (_, count) => {
    setLook('paper', 'light');
    await page.viewport(900, 700);
    await render(talk(count));
    const list = view();
    // A bar with its own room, also at rest
    expect(list.offsetWidth - list.clientWidth).toBe(8);
    await wait(900);
    expect(await markOf(list)).toBeNull();
    const [start, middle, end] = [await goTo(list, 0), await goTo(list, 0.5), await goTo(list, 1)];
    for (const mark of [start, middle, end]) expect(mark).toMatchObject({ high: 8, wide: 2 });
    expect(start?.top).toBeCloseTo(10, -0.5);
    expect(end?.top).toBeCloseTo(list.clientHeight - 18, -0.5);
    await expect.poll(() => list.hasAttribute('data-nd-scrolls'), { timeout: 2000 }).toBe(false);
    expect(await markOf(list)).toBeNull();
  });

  test('older messages that come in do not change its size', async () => {
    setLook('transit', 'dark');
    await page.viewport(900, 700);
    const screen = await render(talk(30, 300));
    const list = view();
    // The first move is the one of the list to its end. It has no mark.
    await expect.poll(() => list.scrollTop).toBeGreaterThan(0);
    await wait(100);
    expect(await goTo(list, 0.4)).toMatchObject({ high: 8, wide: 2 });
    for (const more of [60, 120, 240]) {
      await screen.rerender(talk(30 + more, 300 - more));
      list.scrollBy(0, -20);
      await wait(60);
      expect(await markOf(list)).toMatchObject({ high: 8, wide: 2 });
    }
  });

  // In Safari, it stays until its time is over.
  test.skipIf(server.browser === 'webkit')('its mark goes away together with the list', async () => {
    await page.viewport(900, 700);
    const screen = await render(talk(200));
    await wait(300);
    expect(await goTo(view(), 0.4)).not.toBeNull();
    const ink = document.querySelector('.nd-bar-mark-ink');
    if (!ink) throw new Error('No mark');
    const seen = (): string => getComputedStyle(ink).opacity;
    expect(seen()).toBe('1');
    await screen.rerender(<p>Another page</p>);
    await wait(60);
    expect(ink.isConnected).toBe(true);
    expect(seen()).toBe('0');
  });

  test('a long scroll writes nearly nothing', async () => {
    await page.viewport(900, 700);
    await render(talk(300));
    const list = view();
    await wait(300);
    let writes = 0;
    const observer = new MutationObserver((all) => {
      writes += all.length;
    });
    observer.observe(list, { attributes: true, attributeFilter: ['style', 'data-nd-scrolls'] });
    for (let step = 0; step < 60; step++) {
      list.scrollBy(0, -40);
      await new Promise(requestAnimationFrame);
    }
    // Each of them gives the list new styles. The thumb moves alone, so one at the start is enough.
    expect(writes).toBeLessThan(12);
    observer.disconnect();
  });

  test('a scroll to the side only shows no mark', async () => {
    await page.viewport(414, 700);
    await render(<CodeBlock label="Code" code={'const long = 1; '.repeat(40)} />);
    const box = document.querySelector('.nd-code-block pre');
    if (!box) throw new Error('No code');
    box.scrollLeft = 90;
    await wait(80);
    expect(box.scrollLeft).toBeGreaterThan(0);
    expect(box.hasAttribute('data-nd-scrolls')).toBe(false);
  });
});

const two = (
  <div className="two">
    <ScrollArea label="Area">
      {Array.from({ length: 60 }, (_, at) => (
        <p key={at}>Line {at}</p>
      ))}
    </ScrollArea>
    <Tree
      label="Files"
      options={Array.from({ length: 40 }, (_, at) => ({ value: String(at), label: `File ${String(at)}` }))}
    />
  </div>
);

test('other parts have the same bar', async () => {
  setLook('paper', 'light');
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('.two > * { block-size: 160px }');
  document.adoptedStyleSheets.push(sheet);
  await render(two);
  for (const name of ['.nd-scroll-area', '.nd-tree']) {
    const part = document.querySelector<HTMLElement>(name);
    if (!part) throw new Error(`No ${name}`);
    for (const top of [20, 40]) {
      part.scrollTop = top;
      await wait(80);
    }
    if (old) {
      // The Firefox of the test hides each bar itself, so only the color can tell.
      await userEvent.unhover(part);
      const { scrollbarColor } = getComputedStyle(part);
      expect(scrollbarColor).toMatch(/0\.07\).* rgba\(0, 0, 0, 0\)$/);
      await userEvent.hover(part);
      await expect.poll(() => getComputedStyle(part).scrollbarColor).toContain('0.16)');
    } else {
      expect(part.offsetWidth - part.clientWidth - part.clientLeft * 2).toBe(8);
      expect(part.hasAttribute('data-nd-scrolls')).toBe(true);
    }
  }
  expect(server.browser === 'firefox').toBe(old);
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
});
