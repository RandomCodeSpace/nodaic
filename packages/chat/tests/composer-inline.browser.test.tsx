// What works now, in the line of a field with `inline`.
import { Text, Translation } from '@nodaic/ui';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import type { ReactElement } from 'react';
import { Composer, FileCard, type ComposerLive, type ComposerProps } from '../src/index.ts';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const working: ComposerLive = {
  state: 'Thinking',
  text: 'Check the contrast',
  time: '15s',
  detail: <p>The steps</p>,
  progress: {
    label: 'Tasks',
    text: '3 of 8',
    states: [{ value: 'done', label: 'done', tone: 'success' }],
    items: ['done', 'done', 'done'],
  },
};
const since = (seconds: number): ComposerLive => ({
  ...working,
  time: undefined,
  since: Date.now() - seconds * 1000,
});
const Nothing = (): null => null;
const Field = (props: Partial<ComposerProps>): ReactElement => (
  <Composer
    inline
    onSend={nothing}
    live={working}
    running
    onStop={nothing}
    sendWhileRunning
    {...(props as object)}
  />
);
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const box = (selector: string): DOMRect => find(selector).getBoundingClientRect();
const line = page.getByRole('button', { name: /^Thinking/ });
const high = (): number => (matchMedia('(pointer: coarse)').matches ? 56 : 44);

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(760, 700);
});
afterEach(() => document.documentElement.removeAttribute('dir'));

describe('what works now, in a field of one line', () => {
  test.each([
    ['paper', 'light', 'ltr'],
    ['transit', 'dark', 'rtl'],
  ] as const)('is the start of this line: %s, %s, %s', async (look, scheme, dir) => {
    setLook(look, scheme);
    document.documentElement.dir = dir;
    await render(<Field />);
    const [card, row, text, bar] = ['', '-row', '-field', '-bar'].map((part) =>
      box(part === '-row' ? '.nd-live-row' : `.nd-composer${part}`),
    );
    if (!card || !row || !text || !bar) throw new Error('No part');
    expect(card.height).toBe(high());
    // Its ground goes to three edges of the field.
    expect([row.top, row.bottom]).toEqual([card.top, card.bottom]);
    const order = [card, row, text, bar].map(({ left, right }) => (dir === 'ltr' ? left : -right));
    expect(order[1]).toBeCloseTo(order[0] ?? 0, 1);
    expect(order[2]).toBeGreaterThan(order[1] ?? 0);
    expect(order[3]).toBeGreaterThan(order[2] ?? 0);
    expect(row.width).toBeLessThan(200);
    // The count, and no bar.
    await expect.element(page.getByText('3 of 8')).toBeVisible();
    expect(box('.nd-segment-meter').width).toBe(0);
    expect(document.querySelectorAll('.nd-spinner')).toHaveLength(1);
    await expectNoFaults();
  });

  test('keeps its name, and opens the steps above the line, which stays in its place', async () => {
    await render(
      <div
        ref={(element) => {
          // At the lower end of the window, as in a foot.
          element?.style.setProperty('position', 'fixed');
          element?.style.setProperty('inset', 'auto 20px 0');
        }}
      >
        <Field />
      </div>,
    );
    await expect.element(line).toHaveAccessibleName('Thinking Check the contrast 15s Steps');
    const [row, card] = [box('.nd-live-row'), box('.nd-composer')];
    await line.click();
    await expect.element(line).toHaveAttribute('aria-expanded', 'true');
    expect(box('.nd-live-row')).toEqual(row);
    const [steps, now] = [box('.nd-live-detail'), box('.nd-composer')];
    expect(now.bottom).toBe(card.bottom);
    expect(steps.top).toBe(now.top);
    expect([steps.left, steps.right]).toEqual([now.left, now.right]);
    expect(steps.bottom).toBeCloseTo(row.top, 0);
    await expectNoFaults();
    find('.nd-live-detail').focus();
    find('.nd-live-line').focus();
    await userEvent.keyboard('{Enter}');
    expect(document.querySelector('.nd-live-detail')).toBeNull();
    await expect.element(line).toHaveFocus();
  });

  test('stands at the last line of a longer text, and below files', async () => {
    const screen = await render(<Field defaultValue={'one\ntwo\nthree\nfour'} />);
    const last = (): void => {
      const [card, row, press] = ['.nd-composer', '.nd-live-row', '.nd-live-line'].map(box);
      expect(row?.bottom).toBe(card?.bottom);
      expect(press?.bottom).toBe(card?.bottom);
      expect(press?.height).toBe(high());
      expect(box('.nd-composer-bar').bottom).toBe((card?.bottom ?? 0) - 6);
    };
    expect(box('.nd-composer').height).toBeGreaterThan(80);
    expect(box('.nd-live-row').top).toBe(box('.nd-composer').top);
    last();
    await screen.unmount();
    await render(<Field attachments={<FileCard name="trace.zip" onRemove={nothing} />} />);
    expect(box('.nd-composer-above').bottom).toBeLessThanOrEqual(box('.nd-live-row').top + 0.5);
    last();
    await expectNoFaults();
  });

  test('shows its text if there is no count, and leaves half of the line for the draft', async () => {
    const text = 'The connection to the server stopped and nobody knows why it did that today';
    await render(<Field live={{ state: 'Failed', tone: 'danger', text, time: '1m' }} />);
    const shown = find('.nd-live-text');
    expect(shown.offsetWidth).toBeGreaterThan(100);
    expect(shown.scrollWidth).toBeGreaterThan(shown.clientWidth);
    const card = box('.nd-composer');
    expect(box('.nd-live-row').width).toBeLessThanOrEqual(card.width / 2);
    expect(card.height).toBe(high());
  });

  test('has a line of its own in a narrow place, and with a question', async () => {
    const screen = await render(<Field />);
    for (const width of [470, 390]) {
      await page.viewport(width, 700);
      const [card, row] = [box('.nd-composer'), box('.nd-live')];
      expect([row.left, row.right, row.top]).toEqual([card.left, card.right, card.top]);
      expect(row.bottom).toBeLessThanOrEqual(box('.nd-composer-field').top);
    }
    await page.viewport(760, 700);
    const ask = { id: 'a', question: <Text>Which one?</Text>, yes: 'Yes' };
    await screen.rerender(<Field ask={ask} />);
    const inLine = box('.nd-composer');
    await screen.rerender(<Field ask={ask} inline={false} />);
    expect(box('.nd-composer')).toEqual(inLine);
    expect(box('.nd-live').width).toBe(inLine.width);
  });

  test('has the corners of the field, and a square one below another part', async () => {
    const corners = (): string[] => {
      const { borderStartStartRadius, borderEndStartRadius } = getComputedStyle(find('.nd-live-row'));
      return [borderStartStartRadius, borderEndStartRadius];
    };
    const screen = await render(<Field />);
    const round = getComputedStyle(find('.nd-composer')).borderTopLeftRadius;
    expect(corners()).toEqual([round, round]);
    // A part that draws nothing is no part above it.
    await screen.rerender(<Field attachments={<Nothing />} />);
    expect(corners()).toEqual([round, round]);
    for (const props of [
      { attachments: <FileCard name="trace.zip" /> },
      { above: <Text>A quoted text</Text> },
      { live: { ...working, counts: '3 agents' } as const },
    ]) {
      await screen.rerender(<Field {...props} />);
      expect(corners()).toEqual(['0px', round]);
    }
    await screen.rerender(<Field />);
    await line.click();
    expect(corners()).toEqual(['0px', round]);
  });

  test.each([true, false])(
    'keeps each part in its place while the time counts, inline: %s',
    async (inline) => {
      const units = { day: ' T', hour: ' Std', minute: ' Min', second: ' s', millisecond: ' ms' };
      for (const words of [{}, { locale: 'de', durationUnits: units }]) {
        const at = (seconds: number): ReactElement => (
          <Translation words={words}>
            <Field inline={inline} live={since(seconds)} />
          </Translation>
        );
        const screen = await render(at(2));
        const places = (): number[] =>
          ['.nd-live-text', '.nd-live-line > .nd-icon', '.nd-live-far', '.nd-composer-text'].map(
            (part) => box(part).left,
          );
        const first = places();
        const seen = new Set<string>();
        // 2s, 12s, 1m, 10m, 1h, 10h, 1d and 10d
        for (const seconds of [2, 12, 62, 602, 3602, 36_002, 86_402, 864_002]) {
          await screen.rerender(at(seconds));
          seen.add(find('.nd-live-time').textContent);
          expect(places()).toEqual(first);
        }
        expect(seen.size).toBe(8);
        expect(box('.nd-live-time').height).toBeLessThan(25);
        await screen.unmount();
      }
    },
  );

  test.each(['ltr', 'rtl'])(
    'keeps the text in its place when the work ends while a person types: %s',
    async (dir) => {
      document.documentElement.dir = dir;
      const screen = await render(<Field />);
      const field = page.getByRole('textbox');
      const place = (): number[] => {
        const { left, right, top, height } = box('.nd-composer-text');
        return [dir === 'ltr' ? left : right, top, height, box('.nd-composer').height];
      };
      const beside = place();
      await field.fill('Use the token');
      await screen.rerender(<Field live={undefined} />);
      expect(document.querySelector('.nd-live')).toBeNull();
      expect(place()).toEqual(beside);
      // Also in the empty field, until it has no focus.
      await userEvent.clear(field);
      await expect.element(field).toHaveFocus();
      expect(place()).toEqual(beside);
      await userEvent.tab();
      const start = place();
      expect(Math.abs((start[0] ?? 0) - (beside[0] ?? 0))).toBeGreaterThan(80);

      // The words keep the room without the focus too. The message ends it.
      await screen.rerender(<Field />);
      expect(place()).toEqual(beside);
      await field.fill('Use the token');
      find('.nd-live-line').focus();
      await screen.rerender(<Field live={undefined} />);
      expect(place()).toEqual(beside);
      await field.click();
      await userEvent.keyboard('{Enter}');
      await expect.element(field).toHaveValue('');
      await expect.element(field).toHaveFocus();
      expect(place()).toEqual(start);

      // Nobody types.
      find('.nd-composer-text').blur();
      await screen.rerender(<Field />);
      await screen.rerender(<Field live={undefined} />);
      expect(place()).toEqual(start);
    },
  );

  test('keeps no room in a narrow place, and none after a question', async () => {
    await page.viewport(470, 700);
    const screen = await render(<Field live={undefined} defaultValue="Use the token" />);
    const alone = box('.nd-composer-text');
    await screen.rerender(<Field />);
    await screen.rerender(<Field live={undefined} />);
    expect(box('.nd-composer-text')).toEqual(alone);
    await page.viewport(760, 700);
    const start = box('.nd-composer-text').left;
    await screen.rerender(<Field />);
    await screen.rerender(<Field live={undefined} />);
    expect(box('.nd-composer-text').left).toBeGreaterThan(start + 80);
    const ask = { id: 'a', question: <Text>Which one?</Text>, yes: 'Yes' };
    await screen.rerender(<Field live={undefined} ask={ask} />);
    await screen.rerender(<Field live={undefined} />);
    expect(box('.nd-composer-text').left).toBe(start);
  });

  test('keeps the order of its words from right to left', async () => {
    document.documentElement.dir = 'rtl';
    await render(<Field live={{ ...working, time: '3 min' }} />);
    for (const words of ['3 of 8', '3 min']) {
      const text = page.getByText(words, { exact: true }).element().firstChild;
      if (!text) throw new Error('No words');
      const [first, last] = [0, words.length - 1].map((at) => {
        const range = document.createRange();
        range.setStart(text, at);
        range.setEnd(text, at + 1);
        return range.getBoundingClientRect().left;
      });
      expect(first).toBeLessThan(last ?? 0);
    }
  });

  test('gives its focus to the text when the work ends', async () => {
    const press = vi.fn<() => void>();
    const opens: ComposerLive = { state: 'Thinking', time: '15s', onOpen: press };
    const screen = await render(<Field live={opens} />);
    await line.click();
    expect(press).toHaveBeenCalledOnce();
    find('.nd-live-line').focus();
    await screen.rerender(<Field live={undefined} />);
    await expect.element(page.getByRole('textbox')).toHaveFocus();
    expect(box('.nd-composer').height).toBe(high());
  });
});
