import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Dialog, Row, RowList, ScrollArea } from '../src/index.ts';
import { movement } from './popups.tsx';
import { expectNoFaults, setLook } from './setup.ts';

const nothing = (): void => undefined;
const find = (selector: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(selector);
  if (!element) throw new Error(`No ${selector}`);
  return element;
};
const rows = (count: number) => (
  <RowList label="Pages">
    {Array.from({ length: count }, (_, at) => (
      <Row key={at} onClick={nothing}>
        Page {at}
      </Row>
    ))}
  </RowList>
);
const isShown = (): boolean => getComputedStyle(find('.nd-scroll-more')).visibility === 'visible';

beforeEach(async () => {
  setLook('paper', 'light');
  movement('0s');
  await page.viewport(800, 700);
});
afterEach(() => movement(''));

describe('the words at the lower edge', () => {
  test('are there while something is below, move nothing, and a press goes on by one view', async () => {
    document.documentElement.dataset['ndMotion'] = 'none';
    const screen = await render(
      <ScrollArea label="Settings" fade more>
        {rows(30)}
      </ScrollArea>,
    );
    const box = find('.nd-scroll-area');
    await expect.poll(isShown).toBe(true);
    const height = box.scrollHeight;
    // Not a stop for the Tab key, and nothing for a screen reader
    expect(find('.nd-scroll-more-button').tabIndex).toBe(-1);
    // The mouse of the test scrolls to a button first.
    find('.nd-scroll-more-button').click();
    await expect.poll(() => box.scrollTop).toBeGreaterThan(100);
    // The last complete row of the view before is still in view.
    expect(box.scrollTop).toBeLessThan(box.clientHeight - 32);
    box.scrollTo(0, box.scrollHeight);
    await expect.poll(isShown).toBe(false);
    expect(box.scrollHeight).toBe(height);
    // More comes in.
    await screen.rerender(
      <ScrollArea label="Settings" fade more>
        {rows(60)}
      </ScrollArea>,
    );
    await expect.poll(isShown).toBe(true);
    await expectNoFaults();
    delete document.documentElement.dataset['ndMotion'];
  });

  test('are not there for a short list, and can be own words', async () => {
    const screen = await render(
      <ScrollArea label="Settings" more="All settings">
        {rows(3)}
      </ScrollArea>,
    );
    expect(isShown()).toBe(false);
    expect(find('.nd-scroll-more-button').textContent).toBe('All settings');
    await screen.rerender(<ScrollArea label="Settings">{rows(3)}</ScrollArea>);
    expect(document.querySelector('.nd-scroll-more')).toBeNull();
  });

  test('a row that gets the focus stands above them', async () => {
    await render(
      <ScrollArea label="Settings" fade more>
        {rows(30)}
      </ScrollArea>,
    );
    await expect.poll(isShown).toBe(true);
    const all = document.querySelectorAll<HTMLElement>('.nd-row-main');
    all[0]?.focus();
    for (let step = 0; step < 9; step += 1) await userEvent.keyboard('{ArrowDown}');
    const { bottom } = (document.activeElement ?? document.body).getBoundingClientRect();
    expect(bottom).toBeLessThanOrEqual(find('.nd-scroll-more-button').getBoundingClientRect().top + 1);
  });
});

test('in a window, a thin line stands below the head while the content is scrolled', async () => {
  await render(
    <Dialog title="Pages" defaultOpen more>
      {rows(60)}
    </Dialog>,
  );
  const line = (): string => {
    const { content, height } = getComputedStyle(find('.nd-body-room'), '::before');
    return content === 'none' ? '' : height;
  };
  await expect.poll(isShown).toBe(true);
  expect(line()).toBe('');
  find('.nd-body').scrollTo(0, 50);
  await expect.poll(line).toBe('1px');
  const [room, own] = [
    find('.nd-body-room').getBoundingClientRect(),
    find('.nd-modal').getBoundingClientRect(),
  ];
  // From edge to edge, without the line of the window
  expect(room.width).toBeGreaterThanOrEqual(own.width - 4);
});
