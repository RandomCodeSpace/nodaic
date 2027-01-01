import type { ReactElement } from 'react';
import { afterEach, describe, expect, test } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { CodeBlock, CodeFiles, Rows, ScrollArea, Tree, Workspace, type CodeFilesProps } from '@nodaic/ui';
import { Conversation, Message } from '../src/index.ts';
import { Conversation as Talk } from '../src/next.ts';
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
/** The place of the mark in the page, from the left */
const markAt = (): number =>
  Math.round(document.querySelector('.nd-bar-mark')?.getBoundingClientRect().left ?? 0);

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

/** As from a person: the mark does not show for a step of a script. */
const move = (part: Element, top: number): void => {
  const { left, width } = part.getBoundingClientRect();
  part.dispatchEvent(new WheelEvent('wheel', { bubbles: true, clientX: left + width / 2 }));
  part.scrollTop = top;
};
const goTo = async (part: Element, share: number): Promise<Mark | null> => {
  move(part, (part.scrollHeight - part.clientHeight) * share);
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

/** The width of the bar of the browser in a box */
const barOf = (box: HTMLElement): number => {
  const { borderLeftWidth, borderRightWidth } = getComputedStyle(box);
  return (
    box.offsetWidth -
    box.clientWidth -
    Number.parseFloat(borderLeftWidth) -
    Number.parseFloat(borderRightWidth)
  );
};

/** The pointer at a place from the left of the page */
const press = (part: Element, type: 'pointerdown' | 'pointermove', x: number, buttons = 0): void =>
  void part.dispatchEvent(new PointerEvent(type, { bubbles: true, clientX: x, clientY: 200, buttons }));
/** A long talk at its end, and the place of its bar */
const quiet = async (dir = 'ltr'): Promise<{ list: HTMLElement; bar: number }> => {
  await page.viewport(900, 700);
  await render(<div dir={dir}>{talk(200)}</div>);
  const list = view();
  // The wheel of the last test is over, and the list is at its end.
  await wait(600);
  await expect.poll(() => barOf(list)).toBe(8);
  const { left, right } = list.getBoundingClientRect();
  return { list, bar: dir === 'rtl' ? left + 4 : right - 4 };
};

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
    list.scrollTop = (list.scrollHeight - list.clientHeight) * 0.4;
    for (const more of [60, 120, 240]) {
      await screen.rerender(talk(30 + more, 300 - more));
      // On a slow computer, a picture can come later than the mark goes away.
      await expect
        .poll(
          async () => {
            move(list, list.scrollTop - 20);
            await wait(60);
            return markOf(list);
          },
          { timeout: 4000 },
        )
        .toMatchObject({ high: 8, wide: 2 });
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

  test.each(['ltr', 'rtl'])(
    'its bar goes away while it moves, and nothing in it moves to a side: %s',
    async (dir) => {
      await page.viewport(900, 700);
      await render(<div dir={dir}>{talk(200)}</div>);
      const list = view();
      await wait(300);
      const text = (): number[] => {
        const { left, width } = list.querySelector('p')?.getBoundingClientRect() ?? new DOMRect();
        return [left, width];
      };
      await expect.poll(() => barOf(list)).toBe(8);
      const before = text();
      move(list, list.scrollTop - 40);
      await expect.poll(() => barOf(list)).toBe(0);
      expect(text()).toEqual(before);
      const { left, right } = list.getBoundingClientRect();
      const place = Math.round(dir === 'rtl' ? left + 3 : right - 5);
      await expect.poll(markAt).toBe(place);
      await expect.poll(() => barOf(list)).toBe(8);
      expect(text()).toEqual(before);
      // The mark stays a little longer than that, at the same place.
      expect(markAt()).toBe(place);
    },
  );

  test('has no mark if only a script moves it, also while a person writes', async () => {
    await page.viewport(900, 700);
    // The wheel of the last test is over.
    await wait(600);
    await render(
      <>
        {talk(200)}
        <textarea aria-label="Draft" />
      </>,
    );
    const list = view();
    await wait(300);
    const seen = new Set<string | null>();
    const observer = new MutationObserver(() => seen.add(list.getAttribute('data-nd-scrolls')));
    observer.observe(list, { attributes: true, attributeFilter: ['data-nd-scrolls'] });
    page.getByRole('textbox').element().focus();
    // As lines that come in at the end
    for (let step = 0; step < 5; step++) {
      await userEvent.keyboard('a {ArrowLeft}');
      list.scrollBy(0, -20);
      await wait(80);
    }
    expect([...seen]).toEqual([]);
    list.focus();
    await userEvent.keyboard('{PageUp}');
    await expect.poll(() => [...seen]).toContain('now');
    observer.disconnect();
  });

  test.each(['ltr', 'rtl'])('a person who pulls the bar keeps it: %s', async (dir) => {
    const { list, bar } = await quiet(dir);
    press(list, 'pointerdown', bar, 1);
    list.scrollTop -= 40;
    await wait(60);
    expect(list.hasAttribute('data-nd-scrolls')).toBe(true);
    expect(barOf(list)).toBe(8);
    press(list, 'pointermove', 450);
    move(list, list.scrollTop - 40);
    await expect.poll(() => barOf(list)).toBe(0);
  });

  test('the bar comes back at once for a pointer that goes to it, and soon after one step', async () => {
    const { list, bar } = await quiet();
    move(list, list.scrollTop - 40);
    await expect.poll(() => barOf(list), { interval: 10 }).toBe(0);
    press(list, 'pointermove', 450);
    expect(barOf(list)).toBe(0);
    press(list, 'pointermove', bar);
    expect(barOf(list)).toBe(8);
    press(list, 'pointermove', 450);
    const start = performance.now();
    move(list, list.scrollTop - 40);
    await expect.poll(() => barOf(list), { interval: 10 }).toBe(0);
    await expect.poll(() => barOf(list), { interval: 10 }).toBe(8);
    expect(performance.now() - start).toBeLessThan(500);
  });

  test('new lines that move it after a person do not keep its bar away', async () => {
    const { list } = await quiet();
    move(list, list.scrollTop - 40);
    await expect.poll(() => barOf(list), { interval: 10 }).toBe(0);
    let last = 0;
    for (let step = 0; step < 24; step++) {
      list.scrollTop -= 10;
      await wait(50);
      last = barOf(list);
    }
    expect(last).toBe(8);
    expect(list.hasAttribute('data-nd-scrolls')).toBe(false);
  });

  test('a press or a key that does something else ends its mark: a window can come above it', async () => {
    const { list } = await quiet();
    for (const event of [
      new PointerEvent('pointerdown', { bubbles: true, clientX: 450 }),
      new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }),
    ]) {
      move(list, list.scrollTop - 40);
      await expect.poll(() => list.hasAttribute('data-nd-scrolls'), { interval: 10 }).toBe(true);
      list.dispatchEvent(event);
      expect(list.hasAttribute('data-nd-scrolls')).toBe(false);
      expect(document.querySelector('.nd-bar-mark:popover-open')).toBeNull();
    }
  });

  test('a turn of the wheel at a different place gives it no mark', async () => {
    const { list } = await quiet();
    document.body.dispatchEvent(new WheelEvent('wheel', { bubbles: true }));
    list.scrollTop -= 40;
    await wait(60);
    expect(list.hasAttribute('data-nd-scrolls')).toBe(false);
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
      move(list, list.scrollTop - 40);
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

const lines = Array.from(
  { length: 90 },
  (_, at) => ({ kind: at % 7 ? 'context' : 'added', text: `const n${String(at)} = 1;` }) as const,
);
const files = (props: { variant?: CodeFilesProps['variant'] }): ReactElement => (
  <CodeFiles
    label="Files"
    {...props}
    files={['a.ts', 'b.ts'].map((path) => ({
      path,
      status: 'changed',
      hunks: [{ oldStart: 1, newStart: 1, lines }],
    }))}
    aside={() => <button type="button">Copy</button>}
  />
);
const paragraphs = Array.from({ length: 80 }, (_, at) => <p key={at}>Line {at}</p>);
const boxes: [string, string, ReactElement][] = [
  ['Conversation', '.nd-conversation-view', talk(90)],
  [
    'Conversation from data',
    '.nd-conversation-view',
    <div key="talk" className="box">
      <Talk
        entries={Array.from({ length: 40 }, (_, at) => [
          { kind: 'user', id: `u${String(at)}`, text: `Question ${String(at)}` } as const,
          { kind: 'step', id: `s${String(at)}`, action: 'Read', subject: 'a.ts', took: 1200 } as const,
          {
            kind: 'answer',
            id: `a${String(at)}`,
            text: '| A | B |\n|---|---|\n| 1 | 2 |\n\nWords.',
          } as const,
          { kind: 'turn', id: `t${String(at)}`, took: 60_000 } as const,
        ]).flat()}
      />
    </div>,
  ],
  [
    'Rows',
    '.nd-items',
    <div key="rows" className="box">
      <Rows
        label="Rows"
        rows={Array.from({ length: 90 }, (_, at) => ({
          id: String(at),
          title: `Row ${String(at)}`,
          time: '4m',
          detail: 'Words',
        }))}
      />
    </div>,
  ],
  [
    'CodeFiles',
    '.nd-listing',
    <div key="files" className="box">
      {files({})}
    </div>,
  ],
  [
    'CodeFiles, plain',
    '.nd-listing',
    <div key="plain" className="box">
      {files({ variant: 'plain' })}
    </div>,
  ],
  [
    'CodeFiles, sheet',
    '.nd-listing',
    <div key="sheet" className="box">
      {files({ variant: 'sheet' })}
    </div>,
  ],
  ['Workspace, content', '.nd-workspace-main', <Workspace key="main">{paragraphs}</Workspace>],
  [
    'Workspace, sidebar',
    '.nd-workspace-scroll',
    <Workspace key="side" sidebar={{ label: 'Side', content: <div>{paragraphs}</div> }}>
      Words
    </Workspace>,
  ],
];

// Chromium paints the complete box again in each step if its bar has a design. So the bar goes away while the box moves.
test.skipIf(old).each(boxes)(
  'nothing in it moves to a side when its bar goes away: %s',
  async (_, selector, part) => {
    setLook('paper', 'light');
    await page.viewport(1200, 700);
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('.box { block-size: 500px; display: flex; flex-direction: column }');
    document.adoptedStyleSheets.push(sheet);
    await render(part);
    const box = document.querySelector<HTMLElement>(selector);
    if (!box) throw new Error(`No ${selector}`);
    await expect.poll(() => box.scrollHeight).toBeGreaterThan(box.clientHeight + 100);
    await wait(300);
    await expect.poll(() => barOf(box)).toBe(8);
    const places = (): string[] =>
      [...box.querySelectorAll('*')].map((each) => {
        const { left, right } = each.getBoundingClientRect();
        return `${each.localName}.${each.getAttribute('class') ?? ''} ${left.toFixed(1)} ${right.toFixed(1)}`;
      });
    const before = places();
    box.setAttribute('data-nd-scrolls', 'now');
    expect(barOf(box)).toBe(0);
    expect(places()).toEqual(before);
    box.removeAttribute('data-nd-scrolls');
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
  },
);

test.skipIf(old)('one of two equal parts keeps its bar, because a border makes it wider', async () => {
  await page.viewport(900, 700);
  await render(
    <div className="two">
      {['a', 'b'].map((name) => (
        <div key={name} className="one">
          <ScrollArea label={name}>{paragraphs}</ScrollArea>
        </div>
      ))}
    </div>,
  );
  const sheet = new CSSStyleSheet();
  sheet.replaceSync('.two { display: flex } .one { display: contents } .one > * { flex: 1; min-width: 0 }');
  document.adoptedStyleSheets.push(sheet);
  const [first, second] = document.querySelectorAll<HTMLElement>('.nd-scroll-area');
  if (!first || !second) throw new Error('No parts');
  await wait(100);
  const now = (): string => [first.offsetWidth, second.offsetLeft, barOf(first)].join(' ');
  const rest = now();
  const moving = new Set<string>();
  for (let step = 0; step < 8; step++) {
    move(first, first.scrollTop + 40);
    await new Promise(requestAnimationFrame);
    if (first.hasAttribute('data-nd-scrolls')) moving.add(now());
  }
  expect([...moving]).toEqual([rest]);
  document.adoptedStyleSheets = document.adoptedStyleSheets.filter((one) => one !== sheet);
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
      move(part, top);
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
