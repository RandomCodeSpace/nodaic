// `more` in each part that has it, and the line below the head of a window. See also `scroll-more.browser.test.tsx`.
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import {
  Dialog,
  Drawer,
  Popover,
  Reader,
  Row,
  RowList,
  ScrollArea,
  SearchInput,
  Translation,
  Workspace,
} from '../src/index.ts';
import { movement } from './popups.tsx';
import './rooms.css';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const own = { open: true, onOpenChange: nothing };
type Option = { more?: boolean | string };

const rows = (count = 60): ReactElement => (
  <RowList label="Pages">
    {Array.from({ length: count }, (_, at) => (
      <Row key={at} onClick={nothing}>
        Page {at + 1}
      </Row>
    ))}
  </RowList>
);
const text = Array.from({ length: 60 }, (_, at) => <p key={at}>Line {at + 1} of the report</p>);

const boxes: [string, (option: Option, content?: ReactNode) => ReactElement][] = [
  [
    'ScrollArea',
    (option, content = rows()) => (
      <ScrollArea label="Pages" {...option}>
        {content}
      </ScrollArea>
    ),
  ],
  [
    'ScrollArea with fade',
    (option, content = rows()) => (
      <ScrollArea label="Pages" fade {...option}>
        {content}
      </ScrollArea>
    ),
  ],
  [
    'Dialog',
    (option, content = rows()) => (
      <Dialog {...own} title="Pages" {...option}>
        {content}
      </Dialog>
    ),
  ],
  [
    'Dialog with a search',
    (option, content = rows()) => (
      <Dialog {...own} aria-label="Pages" search={<SearchInput label="Search" />} {...option}>
        {content}
      </Dialog>
    ),
  ],
  [
    'Drawer',
    (option, content = rows()) => (
      <Drawer {...own} title="Pages" {...option}>
        {content}
      </Drawer>
    ),
  ],
  [
    'Reader',
    (option, content = rows()) => (
      <Reader {...own} anchor={null} title="Pages" {...option}>
        {content}
      </Reader>
    ),
  ],
  [
    'Popover',
    (option, content = rows()) => (
      <Popover {...own} anchor={{ x: 10, y: 10 }} title="Pages" {...option}>
        {content}
      </Popover>
    ),
  ],
  [
    'Workspace',
    (option, content = rows()) => (
      <Workspace sidebar={{ label: 'Pages', content, ...option }}>
        <p>Text</p>
      </Workspace>
    ),
  ],
];

function boxOf(): HTMLElement {
  const box = document.querySelector<HTMLElement>('.nd-scroll-area, .nd-body, .nd-workspace-scroll');
  if (!box) throw new Error('no box');
  return box;
}
function words(): HTMLElement {
  const button = document.querySelector<HTMLElement>('.nd-scroll-more-button');
  if (!button) throw new Error('no words');
  return button;
}
const seen = (): boolean => getComputedStyle(words()).visibility === 'visible';

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
  movement('0s');
});
afterEach(() => movement(''));

describe.each(boxes)('%s', (_, boxWith) => {
  test('says that there is more, and never covers the last row', async () => {
    const screen = await render(boxWith({}));
    await expect.poll(() => boxOf().scrollHeight).toBeGreaterThan(boxOf().clientHeight + 200);
    const height = boxOf().scrollHeight;
    expect(document.querySelector('.nd-scroll-more')).toBeNull();
    await screen.rerender(boxWith({ more: true }));
    await expect.poll(seen).toBe(true);
    expect(words().textContent).toBe('More below');
    // It takes no place.
    expect(boxOf().scrollHeight).toBe(height);
    // At the end of the line, on the lower edge.
    const box = boxOf().getBoundingClientRect();
    const place = words().getBoundingClientRect();
    // No strip of a row shows below them.
    const ground = document.querySelector('.nd-scroll-more')?.getBoundingClientRect() ?? new DOMRect();
    expect(box.bottom - ground.bottom).toBeLessThan(1);
    expect(ground.bottom).toBeGreaterThanOrEqual(place.bottom);
    // The bar has 8 px of its own.
    expect(box.right - place.right).toBeLessThanOrEqual(22 + 8);
    await expectNoFaults();

    // With less below than the height of the words, only the soft edge is there.
    boxOf().scrollTop = boxOf().scrollHeight - boxOf().clientHeight - 40;
    await expect.poll(seen).toBe(false);
    boxOf().scrollTop -= 100;
    await expect.poll(seen).toBe(true);
    boxOf().scrollTop = boxOf().scrollHeight;
    await expect.poll(seen).toBe(false);
    const last = [...boxOf().querySelectorAll('.nd-row')].at(-1);
    const { left, top, height: high } = last?.getBoundingClientRect() ?? new DOMRect();
    expect(last?.contains(document.elementFromPoint(left + 20, top + high / 2))).toBe(true);
    expect(boxOf().scrollHeight).toBe(height);
  });

  test('comes and goes with the content', async () => {
    const screen = await render(boxWith({ more: 'Mehr' }, rows(2)));
    await expect.poll(() => words().textContent).toBe('Mehr');
    await new Promise((resolve) => setTimeout(resolve, 100));
    expect(seen()).toBe(false);
    await screen.rerender(boxWith({ more: 'Mehr' }, rows(60)));
    await expect.poll(seen).toBe(true);
    await screen.rerender(boxWith({ more: 'Mehr' }, rows(2)));
    await expect.poll(seen).toBe(false);
  });
});

describe('the line below the head of a window', () => {
  const heads = boxes.filter(([name]) => ['Dialog', 'Drawer', 'Reader', 'Popover'].includes(name));

  test.each(heads)(
    '%s: it is there while the content is scrolled, over the full width',
    async (_, boxWith) => {
      await render(boxWith({}));
      const room = boxOf().parentElement;
      const line = (): string[] => {
        const { content, height, backgroundImage } = getComputedStyle(room ?? document.body, '::before');
        return content === 'none' ? [] : [height, backgroundImage];
      };
      expect(line()).toEqual([]);
      // One line, and no soft edge. A popover has its height only after it found its place.
      await expect
        .poll(() => {
          boxOf().scrollTop = 100;
          return line();
        })
        .toEqual(['1px', 'none']);
      const window = room?.closest('.nd-modal, .nd-popover')?.getBoundingClientRect() ?? new DOMRect();
      const { left, right } = room?.getBoundingClientRect() ?? new DOMRect();
      expect([left - window.left, window.right - right].map(Math.round)).toEqual([1, 1]);
      boxOf().scrollTop = 0;
      await expect.poll(line).toEqual([]);
    },
  );

  test('a search has its own line, and gets no second one', async () => {
    await render(
      <Dialog {...own} aria-label="Pages" search={<SearchInput label="Search" />}>
        {rows()}
      </Dialog>,
    );
    boxOf().scrollTop = 100;
    const room = boxOf().parentElement ?? document.body;
    await expect.poll(() => room.hasAttribute('data-above')).toBe(true);
    expect(getComputedStyle(room, '::before').backgroundColor).toBe('rgba(0, 0, 0, 0)');
  });
});

/** A press at its place. The test tool itself would first scroll to an element. */
const press = (): Promise<void> => {
  const { left, top, width, height } = words().getBoundingClientRect();
  const position = { x: left + width / 2, y: top + height / 2 };
  return userEvent.click(document.documentElement, { position });
};

test('a press scrolls on by one view, and one row stays in view', async () => {
  document.documentElement.dataset['ndMotion'] = 'none';
  await render(
    <Dialog {...own} aria-label="Pages" search={<SearchInput label="Search" />} more>
      {rows()}
    </Dialog>,
  );
  await expect.poll(seen).toBe(true);
  const field = document.querySelector('input');
  await expect.poll(() => document.activeElement).toBe(field);
  await press();
  // Without movement, it is there at once.
  expect(boxOf().scrollTop).toBe(boxOf().clientHeight - 80);
  // The user can go on writing.
  expect(document.activeElement).toBe(field);
  delete document.documentElement.dataset['ndMotion'];
  const before = boxOf().scrollTop;
  await press();
  await expect.poll(() => boxOf().scrollTop).toBe(before + boxOf().clientHeight - 80);
});

test('the Tab key and a screen reader do not find it', async () => {
  await render(
    <>
      <ScrollArea label="Report" more>
        {text}
      </ScrollArea>
      <button type="button">After</button>
    </>,
  );
  await expect.poll(seen).toBe(true);
  expect(page.getByRole('button', { name: 'More below' }).elements()).toHaveLength(0);
  boxOf().focus();
  await userEvent.keyboard('{Tab}');
  await expect.element(page.getByRole('button', { name: 'After' })).toHaveFocus();
});

test('a text without a control is still a stop for the Tab key', async () => {
  await render(
    <Dialog {...own} title="Report" more>
      {text}
    </Dialog>,
  );
  await expect.poll(seen).toBe(true);
  await expect.poll(() => boxOf().tabIndex).toBe(0);
});

const popover = (title: { title: string; hideTitle: true } | { 'aria-label': string }): ReactElement => (
  <Popover {...own} {...title} anchor={{ x: 10, y: 10 }} more>
    {rows()}
  </Popover>
);

test('a popover without a title has no line at its top', async () => {
  for (const title of [{ title: 'Pages', hideTitle: true } as const, { 'aria-label': 'Pages' }]) {
    const screen = await render(popover(title));
    await expect.poll(seen).toBe(true);
    boxOf().scrollTop = 100;
    const edge = (): string => getComputedStyle(boxOf().parentElement ?? document.body, '::before').height;
    await expect.poll(edge).toBe('28px');
    await screen.unmount();
  }
});

test('a row that gets the focus comes out of the words', async () => {
  await render(
    <ScrollArea label="Pages" fade more>
      {rows()}
    </ScrollArea>,
  );
  await expect.poll(seen).toBe(true);
  const row = boxOf().querySelectorAll<HTMLElement>('.nd-row-main')[12];
  row?.focus();
  await expect
    .poll(() => words().getBoundingClientRect().top - (row?.getBoundingClientRect().bottom ?? 0))
    .toBeGreaterThanOrEqual(0);
});

const area = (low: boolean): ReactElement => (
  <Translation words={{ moreBelow: 'Weiter unten' }}>
    <ScrollArea label="Pages" fade more className={low ? 'test-low' : ''}>
      {rows()}
    </ScrollArea>
  </Translation>
);

test('a low box has only its soft edge, and the text can be translated', async () => {
  const screen = await render(area(false));
  await expect.poll(seen).toBe(true);
  expect(words().textContent).toBe('Weiter unten');
  await screen.rerender(area(true));
  await expect.poll(seen).toBe(false);
});
