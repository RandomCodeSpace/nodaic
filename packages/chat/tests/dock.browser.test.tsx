import { createRef, useState, type ReactElement } from 'react';
import { describe, expect, onTestFinished, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Button, Card, flash, ScrollArea, Workspace } from '@nodaic/ui';
import { cutEdges } from '../../ui/tests/cut-edges.ts';
import { finger } from '../../ui/tests/finger.ts';
import { hold } from '../../ui/tests/workspace-tools.ts';
import {
  Composer,
  Conversation,
  Message,
  MessageRail,
  Notice,
  Prompts,
  TurnLine,
  Welcome,
  type ConversationControl,
  type ConversationProps,
} from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';
import './dock.css';

function find(selector: string): HTMLElement {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
}
const dock = (): HTMLElement => find('.nd-conversation-dock');
const view = (): HTMLElement => find('.nd-conversation-view');
const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));
const last = (): number => find('#m29').getBoundingClientRect().bottom;
const over = (): HTMLElement => find('.nd-conversation-over');
const now = (): Element | null => document.activeElement;
const nothing = (): void => undefined;
const many = Array.from({ length: 30 }, (_, index) => (
  <Message key={index} id={`m${String(index)}`} from={index % 2 ? 'assistant' : 'user'}>
    <p>Message {index}</p>
  </Message>
));
const Chat = (props: Extract<ConversationProps, { place?: undefined }>): ReactElement => (
  <div className="test-view">
    <Conversation {...props}>{props.children ?? many}</Conversation>
  </div>
);
const color = (element: Element): string => getComputedStyle(element).backgroundColor;
const size = (selector: string): { left: number; right: number; width: number } => {
  const { left, right, width } = find(selector).getBoundingClientRect();
  return { left, right, width };
};
const Grows = (): ReactElement => {
  const [count, setCount] = useState(2);
  return (
    <div className="test-fit">
      <Button onClick={() => setCount(12)}>More</Button>
      <Conversation dock="Answer">{many.slice(0, count)}</Conversation>
    </div>
  );
};

describe('the dock', () => {
  test('stands below the box, and has a soft edge only while messages are behind it', async () => {
    await page.viewport(900, 600);
    await render(<Chat dock={<button type="button">Answer</button>} />);
    await expect.poll(() => view().scrollTop).toBeGreaterThan(0);
    await expect.poll(() => dock().hasAttribute('data-edge')).toBe(false);
    // The list tells the first scroll to its end in the next pictures.
    await wait(100);
    view().scrollTop = 100;
    await expect.poll(() => dock().hasAttribute('data-edge')).toBe(true);
    expect(view().contains(dock())).toBe(false);
    expect(Math.abs(dock().getBoundingClientRect().top - view().getBoundingClientRect().bottom)).toBeLessThan(
      1,
    );
    // The messages get their real heights on the way, so one step does not always reach the end.
    await expect
      .poll(() => {
        view().scrollTop = view().scrollHeight;
        return dock().hasAttribute('data-edge');
      })
      .toBe(false);
  });

  test('an empty field in it has one line, and grows with the text', async () => {
    await render(<Chat dock={<Composer onSend={nothing} />} />);
    const sheet = find('.nd-composer-sheet');
    const line = Number.parseFloat(getComputedStyle(sheet).lineHeight);
    expect(sheet.offsetHeight).toBeLessThan(2 * line);
    await userEvent.fill(page.getByRole('textbox'), 'One\nTwo\nThree');
    expect(sheet.offsetHeight).toBeGreaterThan(3 * line);
  });

  test('has the color of a card and of the page', async () => {
    const conversation = <Conversation dock="Answer">{many}</Conversation>;
    const screen = await render(<Card>{conversation}</Card>);
    expect(color(view())).toBe(color(find('.nd-card')));
    await screen.unmount();
    await render(conversation);
    expect(color(view())).toBe(color(document.body));
  });

  test('a key and a press in it do nothing in the list', async () => {
    await page.viewport(900, 600);
    const control = createRef<ConversationControl>();
    await render(<Chat control={control} dock={<Composer onSend={nothing} />} />);
    await expect.poll(() => view().scrollTop).toBeGreaterThan(0);
    await wait(100);
    control.current?.goTo(find('#m9'), { light: false });
    const place = (): number =>
      Math.round(find('#m9').getBoundingClientRect().top - view().getBoundingClientRect().top);
    await expect.poll(() => Math.abs(place() - 12)).toBeLessThanOrEqual(1);
    const before = place();
    // The person writes. A message above gets its real height, and the target keeps its place.
    await userEvent.click(page.getByRole('textbox'));
    await userEvent.keyboard('A');
    find('#m2').append(Object.assign(document.createElement('p'), { textContent: 'More' }));
    await wait(50);
    // WebKit scrolls by complete pixels.
    expect(Math.abs(place() - before)).toBeLessThanOrEqual(1);
    const { scrollTop } = view();
    await userEvent.keyboard('{PageUp}{Home}');
    await wait(100);
    expect(view().scrollTop).toBe(scrollTop);
  });

  test('the text at the end stays above a field that grows, and other text does not move', async () => {
    await page.viewport(900, 600);
    await render(<Chat dock={<Composer onSend={nothing} />} />);
    await expect.poll(() => view().scrollTop).toBeGreaterThan(0);
    await userEvent.fill(page.getByRole('textbox'), 'One\n'.repeat(5));
    await wait(100);
    expect(last()).toBeLessThanOrEqual(dock().getBoundingClientRect().top);
    expect(last()).toBeGreaterThan(dock().getBoundingClientRect().top - 24);
    view().scrollTop = 200;
    await wait(100);
    const seen = [...document.querySelectorAll('.nd-message')].find(
      (message) => message.getBoundingClientRect().top > view().getBoundingClientRect().top,
    );
    const top = seen?.getBoundingClientRect().top ?? 0;
    await userEvent.fill(page.getByRole('textbox'), '');
    await wait(100);
    expect(Math.abs((seen?.getBoundingClientRect().top ?? 0) - top)).toBeLessThanOrEqual(1);
  });
});

describe('the width', () => {
  const rail = (
    <MessageRail
      messages={Array.from({ length: 15 }, (_, index) => ({ id: `m${String(index * 2)}`, text: 'Why?' }))}
    />
  );

  test('`full` gives the complete width, and the text and the field have the same edges', async () => {
    await page.viewport(1500, 600);
    const parts = { rail, dock: <Composer onSend={nothing} />, toEndButton: true };
    const screen = await render(<Chat {...parts} />);
    await expect.element(page.getByRole('slider')).toBeVisible();
    expect(size('#m1').width).toBe(46 * 16);
    await screen.rerender(<Chat {...parts} width="full" />);
    await expect.element(page.getByRole('slider')).toBeVisible();
    const place = size('.test-view');
    // The message has 8 px around its text.
    expect(size('#m1').right - 8).toBeLessThanOrEqual(size('[role="slider"]').left);
    expect(size('#m1').left + 8 - place.left).toBe(24);
    expect(size('.nd-composer').left).toBe(size('#m1').left + 8);
    expect(size('.nd-composer').right).toBe(size('#m1').right - 8);
    await expectNoFaults();
  });

  test.each([
    [1280, 'medium', 'ltr'],
    [1280, 'medium', 'rtl'],
    [1280, 'full', 'ltr'],
    [700, 'full', 'rtl'],
    [390, 'medium', 'ltr'],
    [390, 'full', 'rtl'],
  ] as const)(
    'the button to the end stands at the end of the lines: %i px, %s, %s',
    async (width, form, direction) => {
      await page.viewport(width, 600);
      document.documentElement.dir = direction;
      onTestFinished(() => {
        document.documentElement.dir = '';
      });
      const props = { ...(form === 'full' ? { width: form } : {}), rail, toEndButton: true };
      const screen = await render(<Chat {...props} dock={<Composer onSend={nothing} />} />);
      const hasRail = width > 576;
      await (hasRail ? expect.element(page.getByRole('slider')).toBeVisible() : wait(100));
      const line = size('.nd-composer');
      const [end, side] = direction === 'ltr' ? (['right', 1] as const) : (['left', -1] as const);
      const isBeside = (newMessages?: number): void => {
        const jump = size('.nd-conversation-jump');
        expect(jump[end]).toBeCloseTo(line[end], 1);
        expect(jump.width).toBeGreaterThanOrEqual(44);
        if (newMessages === undefined) expect(jump.width).toBe(44);
        if (!hasRail) return;
        const marks = size('[role="slider"]');
        expect(((direction === 'ltr' ? marks.left : marks.right) - jump[end]) * side).toBeGreaterThanOrEqual(
          -0.1,
        );
      };
      isBeside();
      await screen.rerender(<Chat {...props} newMessages={12} dock={<Composer onSend={nothing} />} />);
      isBeside(12);
      // Without a field, it stands at the end of the text.
      await screen.rerender(<Chat {...props} />);
      const text = size('[data-from="assistant"] > .nd-message-body');
      expect(size('.nd-conversation-jump')[end]).toBeCloseTo(text[end], 1);
    },
  );

  test.each([
    [1280, 'medium', 'ltr'],
    [1280, 'full', 'ltr'],
    [1280, 'full', 'rtl'],
    [760, 'medium', 'ltr'],
    [390, 'medium', 'ltr'],
    [390, 'full', 'ltr'],
  ] as const)('one line for all: %i px, %s, %s', async (width, form, direction) => {
    await page.viewport(width, 700);
    document.documentElement.dir = direction;
    const bar = document.createElement('style');
    onTestFinished(() => {
      bar.remove();
      document.documentElement.dir = '';
    });
    const start = (selector: string): number => {
      const range = document.createRange();
      range.selectNodeContents(find(selector));
      const { left, right } = range.getBoundingClientRect();
      return direction === 'ltr' ? left : right;
    };
    // A page with a classic scroll bar, and one where the bar lies over the content, as on a phone. The page measures its
    // bar again only with a new zoom.
    for (const [rule, zoom] of [
      ['', 1],
      [
        '.nd-conversation-view { scrollbar-width: none } .nd-conversation { --nd-conversation-bar: var(--nd-own-bar, 0px) }',
        2,
      ],
    ] as const) {
      const ratio = vi.spyOn(window, 'devicePixelRatio', 'get').mockReturnValue(zoom);
      onTestFinished(() => ratio.mockRestore());
      bar.textContent = rule;
      document.head.append(bar);
      const screen = await render(
        <Chat {...(form === 'full' ? { width: form } : {})} dock={<Composer onSend={nothing} />}>
          <Welcome title="Hello" description="Ask a question.">
            <Prompts title="Ideas" options={[{ value: 'a', label: 'Build' }]} onSelect={nothing} />
          </Welcome>
          <Message from="user">A question</Message>
          <Message from="assistant">
            <p>An answer</p>
            <hr />
          </Message>
          <TurnLine time="28s" />
          <Notice>A note</Notice>
        </Chat>,
      );
      const field = find('.nd-composer-text');
      const box = field.getBoundingClientRect();
      const text = direction === 'ltr' ? box.left + 8 : box.right - 8;
      for (const part of ['.nd-welcome-title', '.nd-welcome-text', '.nd-prompts-title', '.nd-prompt-text'])
        expect(Math.abs(start(part) - text), part).toBeLessThan(0.1);
      // The box of the field is the line for all other parts, at a fixed distance from the edge.
      const [composer, place] = [size('.nd-composer'), size('.test-view')];
      const side = width < 576 ? 16 : 24;
      if (form === 'full' || width < 768) expect(composer.left - place.left).toBeCloseTo(side, 1);
      const same = (part: string): void => {
        expect(size(part).left, part).toBeCloseTo(composer.left, 1);
        expect(size(part).right, part).toBeCloseTo(composer.right, 1);
      };
      same('.nd-prompts-list');
      same('[data-from="assistant"] > .nd-message-body');
      same('.nd-message hr');
      same('.nd-turn');
      same('.nd-notice');
      const own = size('[data-from="user"] > .nd-message-body');
      if (direction === 'ltr') expect(own.right).toBeCloseTo(composer.right, 1);
      else expect(own.left).toBeCloseTo(composer.left, 1);
      // The space around a message is there, and nothing goes out of the box.
      expect(composer.left - size('.nd-message').left).toBeGreaterThan(0);
      expect(view().scrollWidth).toBe(view().clientWidth);
      expect(cutEdges('.test-view')).toEqual([]);
      await screen.unmount();
    }
  });

  test('in `full`, a column that opens beside it does not move the text to the side', async () => {
    const lefts: number[] = [];
    await page.viewport(1500, 600);
    const screen = await render(<Chat width="full" />);
    for (const width of [1500, 1200, 900]) {
      await page.viewport(width, 600);
      lefts.push(size('#m1 > .nd-message-body').left);
    }
    expect(new Set(lefts).size).toBe(1);
    await page.viewport(500, 600);
    expect(size('#m1 > .nd-message-body').left).toBe((lefts[0] ?? 0) - 8);
    await screen.unmount();
  });

  test('in a small place, both forms are the same', async () => {
    await page.viewport(500, 600);
    const screen = await render(<Chat rail={rail} dock={<Composer onSend={nothing} />} />);
    const [text, field] = [size('#m1'), size('.nd-composer')];
    await screen.rerender(<Chat width="full" rail={rail} dock={<Composer onSend={nothing} />} />);
    expect(size('#m1')).toEqual(text);
    expect(size('.nd-composer')).toEqual(field);
    await wait(100);
    await expect.element(page.getByRole('slider')).not.toBeInTheDocument();
  });

  test('a place without a height or a width of its own takes the ones of the content', async () => {
    await page.viewport(1000, 600);
    await render(<Grows />);
    const before = view().getBoundingClientRect();
    expect(before.height).toBeGreaterThan(50);
    expect(before.width).toBeGreaterThan(400);
    await userEvent.click(page.getByRole('button', { name: 'More' }));
    await expect.poll(() => view().getBoundingClientRect().height).toBeGreaterThan(before.height * 2);
    expect(view().scrollHeight).toBe(view().clientHeight);
  });
});

test('the line for the focus shows only after a key', async () => {
  await page.viewport(900, 600);
  const focus = vi.fn<() => void>();
  await render(
    <div className="test-view">
      <Conversation place="own" atEnd onToEnd={nothing} onFocus={focus}>
        {many}
      </Conversation>
    </div>,
  );
  const line = (): string => getComputedStyle(view()).outlineStyle;
  await userEvent.click(view());
  expect(document.activeElement).toBe(view());
  await userEvent.keyboard('{PageDown}{PageUp}');
  expect(line()).toBe('none');
  view().blur();
  await userEvent.click(document.body, { position: { x: 1, y: 1 } });
  await userEvent.keyboard('{Tab}');
  if (document.activeElement !== view()) view().focus();
  expect(line()).toBe('solid');
  expect(getComputedStyle(view()).outlineWidth).toBe('1px');
  view().blur();
  view().focus();
  expect(focus.mock.calls.length).toBeGreaterThan(1);
  await expectNoFaults();
});

describe('a view over the messages', () => {
  const rail = (
    <MessageRail
      messages={Array.from({ length: 15 }, (_, index) => ({ id: `m${String(index * 2)}`, text: 'Why?' }))}
    />
  );
  const parts = { rail, toEndButton: true, dock: <Composer onSend={nothing} /> };
  const files = (
    <section aria-label="Files">
      <button type="button">First file</button>
      {Array.from({ length: 40 }, (_, index) => (
        <p key={index}>File {index}</p>
      ))}
    </section>
  );

  test('covers the box, the rail and the button to the end, and not the field', async () => {
    await page.viewport(1000, 600);
    const screen = await render(<Chat {...parts} />);
    await expect.element(page.getByRole('slider')).toBeVisible();
    await wait(100);
    view().scrollTop = 300;
    await wait(100);
    const before = view().getBoundingClientRect();
    // The heights of far messages can become known while the view covers them. So the text counts, and not the scroll.
    const row = [...view().querySelectorAll('.nd-message')].find(
      (message) => message.getBoundingClientRect().bottom > before.top,
    );
    const place = row?.getBoundingClientRect().top ?? Number.NaN;
    await screen.rerender(<Chat {...parts} over={files} />);
    expect(over().getBoundingClientRect()).toEqual(before);
    expect(color(over())).toBe(color(document.body));
    expect(view().closest('[inert], [data-nd-behind]')).not.toBeNull();
    await expect.element(page.getByRole('slider')).not.toBeInTheDocument();
    await expect
      .element(page.getByRole('button', { name: 'Go to the newest message' }))
      .not.toBeInTheDocument();
    for (const x of [before.left + 30, before.left + before.width / 2, before.right - 35])
      expect(over().contains(document.elementFromPoint(x, before.bottom - 10))).toBe(true);
    // The high content of the view scrolls in it.
    expect(over().scrollHeight).toBeGreaterThan(over().clientHeight + 100);
    await userEvent.fill(page.getByRole('textbox'), 'A question');
    await expect.element(page.getByRole('textbox')).toHaveValue('A question');
    await expectNoFaults();
    await screen.rerender(<Chat {...parts} />);
    await expect.poll(() => row?.getBoundingClientRect().top).toBeCloseTo(place, 0);
    expect(view().closest('[inert], [data-nd-behind]')).toBeNull();
    await expect.element(page.getByRole('slider')).toBeVisible();
  });

  test('gives the focus back to where it was', async () => {
    await page.viewport(1000, 600);
    const field = page.getByRole('textbox');
    const screen = await render(<Chat {...parts} />);
    await expect.element(page.getByRole('slider')).toBeVisible();
    // From the list, and from the rail that is hidden in the meantime.
    for (const start of [view(), find('[role="slider"]')]) {
      start.focus();
      await screen.rerender(<Chat {...parts} over={files} />);
      expect(now()).toBe(over());
      await userEvent.click(page.getByRole('button', { name: 'First file' }));
      await screen.rerender(<Chat {...parts} />);
      await expect.poll(now).toBe(start);
    }
    // The person writes, and the view does not take the focus.
    await userEvent.click(field);
    await screen.rerender(<Chat {...parts} over={files} />);
    expect(now()).toBe(field.element());
    find('.nd-conversation-over button').focus();
    await screen.rerender(<Chat {...parts} />);
    await expect.poll(now).toBe(field.element());
    // The person left the view, for example with a press on the field.
    view().focus();
    await screen.rerender(<Chat {...parts} over={files} />);
    await userEvent.click(field);
    await screen.rerender(<Chat {...parts} />);
    await wait(50);
    expect(now()).toBe(field.element());
  });
});

test.runIf(server.browser === 'chromium')(
  'on a phone, the draft has the letters of the sent message',
  async () => {
    await page.viewport(390, 700);
    await finger(true);
    try {
      for (const look of ['paper', 'transit'] as const) {
        setLook(look, 'light');
        const screen = await render(
          <Chat size="large" dock={<Composer onSend={nothing} />}>
            <Message from="user" size="large">
              Hello
            </Message>
          </Chat>,
        );
        const letters = (selector: string): string[] => {
          const { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing } = getComputedStyle(
            find(selector),
          );
          return [fontFamily, fontSize, fontWeight, lineHeight, letterSpacing];
        };
        expect(letters('.nd-composer-text')).toEqual(letters('.nd-message-body'));
        expect(letters('.nd-composer-text').slice(1, 4)).toEqual(['16px', expect.any(String), '25px']);
        // A field without a size too: a smaller text would make the browser zoom in.
        await screen.rerender(<Chat dock={<Composer onSend={nothing} />} />);
        expect(letters('.nd-composer-text').slice(1, 4)).toEqual(['16px', expect.any(String), '25px']);
        await screen.unmount();
      }
    } finally {
      await finger(false);
      setLook('paper', 'light');
    }
  },
);

const Frame = ({ draft = 1 }: { draft?: number }): ReactElement => (
  <div className="test-frame">
    <Workspace storageKey="below" bottom={{ label: 'Output', content: 'Lines' }}>
      <header className="test-head">Title</header>
      <Conversation dock={<Composer onSend={nothing} key={draft} defaultValue={'Line\n'.repeat(draft)} />}>
        {many}
      </Conversation>
    </Workspace>
  </div>
);
/** The field for a message is complete, and some lines of the conversation are above it. */
const isComplete = (): boolean => {
  const main = find('.nd-workspace-main').getBoundingClientRect();
  const field = find('.nd-composer').getBoundingClientRect();
  const lines = field.top - view().getBoundingClientRect().top;
  return field.bottom <= main.bottom + 0.5 && lines >= 110 && view().clientHeight >= 100;
};

describe('a panel below a conversation', () => {
  // A person pulled the panel over the field, and could not send the message any more.
  test('never covers the field for a message', async () => {
    onTestFinished(() => localStorage.removeItem('below:bottom'));
    await page.viewport(1100, 700);
    const screen = await render(<Frame />);
    await expect
      .poll(() => find('.nd-workspace-column').style.getPropertyValue('--nd-main-least'))
      .not.toBe('');
    const line = find('.nd-workspace-bottom > .nd-handle');
    // By the keys
    line.focus();
    await userEvent.keyboard('{End}');
    await expect.poll(isComplete).toBe(true);
    // By the pointer
    const drag = hold(line);
    drag.move(-400);
    drag.end();
    await expect.poll(isComplete).toBe(true);
    // The window gets lower, and then the draft gets longer.
    await page.viewport(1100, 520);
    await expect.poll(isComplete).toBe(true);
    await page.viewport(1100, 700);
    await screen.rerender(<Frame draft={5} />);
    await expect.poll(isComplete).toBe(true);
    // A size of the last visit
    localStorage.setItem('below:bottom', '2000');
    await screen.unmount();
    await render(<Frame />);
    await expect.poll(isComplete).toBe(true);
  });
});

test('"More below" in the card of the field has the color of the card', async () => {
  await render(
    <Chat
      dock={
        <Composer
          onSend={nothing}
          above={
            <ScrollArea label="Questions" more="More below" className="test-low">
              {Array.from({ length: 20 }, (_, line) => (
                <p key={line}>Line {line}</p>
              ))}
            </ScrollArea>
          }
        />
      }
    />,
  );
  const card = find('.nd-composer');
  const strip = document.querySelector('.nd-scroll-more') ?? find('.test-low');
  const probe = document.createElement('i');
  probe.style.outlineColor = 'var(--nd-surface)';
  strip.append(probe);
  expect(getComputedStyle(probe).outlineColor).toBe(color(card));
});

test('after a jump, the card of the person has the light, and not the row behind it', async () => {
  document.documentElement.dataset['ndMotion'] = 'none';
  onTestFinished(() => {
    delete document.documentElement.dataset['ndMotion'];
  });
  await render(<Chat />);
  const [own, answer] = [find('#m28'), find('#m29')];
  flash(own);
  flash(answer);
  const card = getComputedStyle(find('#m28 > .nd-message-body'), '::after');
  expect(getComputedStyle(own, '::after').backgroundColor).toBe('rgba(0, 0, 0, 0)');
  expect(card.backgroundColor).toBe(getComputedStyle(answer, '::after').backgroundColor);
  expect(card.opacity).toBe(getComputedStyle(answer, '::after').opacity);
  expect(card.borderTopLeftRadius).toBe(
    getComputedStyle(find('#m28 > .nd-message-body')).borderTopLeftRadius,
  );
});
