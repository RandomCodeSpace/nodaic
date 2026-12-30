import { Button, EditIcon, IconButton, MoreIcon, Tag } from '@nodaic/ui';
import type { ReactElement, ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { cdp, page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Message, MessageActions, Step, StepList, TurnLine } from '../src/index.ts';
import { setLook } from './setup.ts';

// A long conversation has hundreds of bars that nobody sees. Each one that is a group or a layer costs time in each picture
// of a scroll, most of all on a computer without a graphics card. So a hidden bar must have nothing to draw.

const nothing = (): void => undefined;
const edit = (
  <IconButton label="Edit" size="small">
    <EditIcon />
  </IconButton>
);
const time = <time dateTime="2026-03-12T09:14">09:14</time>;

const bars: Record<string, (tools: ReactNode) => ReactElement> = {
  'a message of the user': (tools) => (
    <Message
      from="user"
      actionsPlace="over"
      actions={tools && <MessageActions copy="a">{tools}</MessageActions>}
    >
      A question
    </Message>
  ),
  'an answer': (tools) => (
    <Message
      from="assistant"
      actionsPlace="over"
      actions={tools && <MessageActions copy="a">{tools}</MessageActions>}
    >
      An answer
    </Message>
  ),
  'a turn': (tools) => <TurnLine time="4s" detail="…" actions={tools} />,
  'a step': (tools) => (
    <StepList label="Work">
      <Step title="Searched" detail="…" actions={tools} />
    </StepList>
  ),
};
const rowOf = '.nd-message, .nd-turn-row, .nd-work';
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];

/** How many groups the browser makes for the page: a part with `opacity`, `z-index` and so on. */
async function groups(): Promise<number> {
  const { documents } = await cdp().send('DOMSnapshot.captureSnapshot', {
    computedStyles: [],
    includePaintOrder: true,
  });
  return documents.reduce((sum, { layout }) => sum + layout.stackingContexts.index.length, 0);
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(900, 500);
  await userEvent.hover(document.documentElement, { position: { x: 890, y: 490 } });
});
afterEach(() => page.viewport(1000, 700));

describe.each(Object.entries(bars))('the hidden buttons of %s', (_, draw) => {
  test.runIf(server.browser === 'chromium')('make no group', async () => {
    const screen = await render(draw(null));
    const before = await groups();
    await screen.rerender(
      draw(
        <>
          {edit}
          {time}
        </>,
      ),
    );
    expect(await groups()).toBe(before);
    // This shows that the count sees a group: a button with a ground needs one, but only one for the complete bar.
    await screen.rerender(
      draw(
        <>
          {edit}
          <Button size="tiny">Undo</Button>
          <Tag>New</Tag>
        </>,
      ),
    );
    expect(await groups()).toBe(before + 1);
  });

  test('draw nothing, and stay for the Tab key and a screen reader', async () => {
    await render(
      draw(
        <>
          {edit}
          {time}
        </>,
      ),
    );
    const bar = all('.nd-late')[0];
    if (!bar) throw new Error('No bar');
    const none = 'rgba(0, 0, 0, 0)';
    const look = (): string[] => {
      const { opacity, backgroundColor, borderTopColor, borderTopWidth, color } = getComputedStyle(bar);
      return [opacity, backgroundColor, borderTopWidth === '0px' ? none : borderTopColor, color];
    };
    expect(look()).toEqual(['1', none, none, none]);
    const parts = (): string[] =>
      all('.nd-late .nd-button').flatMap((button) => [
        getComputedStyle(button).position,
        getComputedStyle(button, '::after').content,
        getComputedStyle(button).visibility,
        getComputedStyle(button.querySelector('svg') ?? button).visibility,
      ]);
    expect(new Set(parts())).toEqual(new Set(['static', 'none', 'visible', 'hidden']));
    expect(getComputedStyle(all('.nd-late time')[0] ?? bar).color).toBe(none);
    const button = page.getByRole('button', { name: 'Edit' });
    await expect.element(button).toBeInTheDocument();
    // With the pointer on its row, and then with the focus
    const shown = (): boolean =>
      getComputedStyle(button.element().querySelector('svg') ?? bar).visibility === 'visible';
    await userEvent.hover(all(rowOf)[0] ?? bar, { position: { x: 20, y: 10 } });
    await expect.poll(shown).toBe(true);
    await userEvent.hover(document.documentElement, { position: { x: 890, y: 490 } });
    await expect.poll(shown).toBe(false);
    for (let press = 0; press < 5 && document.activeElement !== button.element(); press += 1)
      await userEvent.tab();
    await expect.element(button).toHaveFocus();
    expect(shown()).toBe(true);
    expect(getComputedStyle(button.element()).color).not.toBe(none);
  });
});

test('a bar with a menu that is open stays', async () => {
  await render(
    <Message
      from="user"
      actionsPlace="over"
      actions={
        <MessageActions copy="a" onClick={nothing}>
          <IconButton label="More" aria-expanded>
            <MoreIcon />
          </IconButton>
        </MessageActions>
      }
    >
      A question
    </Message>,
  );
  expect(getComputedStyle(all('.nd-late svg')[0] ?? document.body).visibility).toBe('visible');
});
