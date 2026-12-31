import type { ReactElement } from 'react';
import { describe, expect, test } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { EditIcon, IconButton } from '@nodaic/ui';
import { Conversation, FileCard, Message, MessageActions } from '../src/index.ts';
import { setLook } from './setup.ts';
import './story.css';

const tools = (size?: 'small' | 'tiny'): ReactElement => (
  <MessageActions copy="A">
    <IconButton label="Edit" size={size}>
      <EditIcon />
    </IconButton>
    <time dateTime="2026-12-31T10:42">10:42</time>
  </MessageActions>
);
const words = 'A longer question goes over some lines, because the card is not as wide as the page. '.repeat(
  3,
);

const middle = ({ top, bottom }: DOMRect): number => (top + bottom) / 2;
const find = (selector: string, from: ParentNode = document): HTMLElement => {
  const found = from.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector}`);
  return found;
};
/** The middle of the last line of words in an element */
const lastLine = (element: Element): number => {
  const range = document.createRange();
  range.selectNodeContents(element);
  return middle([...range.getClientRects()].at(-1) ?? new DOMRect());
};

/** How far the time and each icon are from the last line. The letters of Transit stand lower in their line. */
async function away(of: string): Promise<number[]> {
  await userEvent.hover(find('.nd-message-body'));
  const line = lastLine(find(of));
  const probe = getComputedStyle(find(of));
  const lower =
    (Number.parseFloat(probe.getPropertyValue('--nd-nudge')) * Number.parseFloat(probe.fontSize)) / 2;
  return [
    lastLine(find('time')) - line,
    ...[...document.querySelectorAll('.nd-message-tools .nd-icon')].map(
      (icon) => middle(icon.getBoundingClientRect()) - (line - lower),
    ),
  ];
}
const talk = (message: ReactElement, size?: 'large'): ReactElement => (
  <div className="box">
    <Conversation label="Talk" size={size}>
      {message}
    </Conversation>
  </div>
);

describe.each([
  ['paper', 'light'],
  ['transit', 'dark'],
] as const)('the actions beside a card: %s', (look, scheme) => {
  test.each([
    ['one line', 'Fix it', undefined, undefined],
    ['many lines', words, undefined, undefined],
    ['large letters', words, 'large', undefined],
    ['small buttons', 'Fix it', undefined, 'small'],
    ['tiny buttons', 'Fix it', undefined, 'tiny'],
  ] as const)('stand on the last line of the words: %s', async (_, text, size, button) => {
    setLook(look, scheme);
    await page.viewport(900, 700);
    await render(
      talk(
        <Message from="user" actions={tools(button)} actionsPlace="over">
          <p>{text}</p>
        </Message>,
        size,
      ),
    );
    for (const far of await away('.nd-message-body p')) expect(Math.abs(far)).toBeLessThan(1.1);
    // They cover nothing there, so they need no box.
    const { backgroundColor, borderTopWidth, paddingTop } = getComputedStyle(find('.nd-message-actions'));
    expect([backgroundColor, borderTopWidth, paddingTop]).toEqual(['rgba(0, 0, 0, 0)', '0px', '0px']);
    // They stay in the message, because the browser cuts what is outside of it.
    const message = find('.nd-message').getBoundingClientRect();
    for (const each of document.querySelectorAll('.nd-message-tools > *')) {
      const { top, bottom } = each.getBoundingClientRect();
      expect(top).toBeGreaterThanOrEqual(message.top - 4);
      expect(bottom).toBeLessThanOrEqual(message.bottom + 4);
    }
  });

  test('stand on the line of the button that shows the rest', async () => {
    setLook(look, scheme);
    await page.viewport(900, 900);
    await render(
      talk(
        <Message from="user" actions={tools()} actionsPlace="over" cut>
          <p>{words.repeat(12)}</p>
        </Message>,
      ),
    );
    await expect.element(page.getByRole('button', { name: 'Show all' })).toBeVisible();
    for (const far of await away('.nd-more > .nd-button')) expect(Math.abs(far)).toBeLessThan(1.6);
  });
});

test('they stand at the lower end of a file, and on the other side from right to left', async () => {
  setLook('paper', 'light');
  await page.viewport(900, 700);
  document.documentElement.dir = 'rtl';
  await render(
    talk(
      <Message
        from="user"
        actions={tools()}
        actionsPlace="over"
        attachments={<FileCard name="report.pdf" size={20_480} />}
      />,
    ),
  );
  await userEvent.hover(find('.nd-message-body'));
  const [card, bar] = [find('.nd-message-body'), find('.nd-message-tools')].map((part) =>
    part.getBoundingClientRect(),
  );
  document.documentElement.removeAttribute('dir');
  expect((bar?.left ?? 0) - (card?.right ?? 0)).toBeCloseTo(8, 0);
  expect((card?.bottom ?? 0) - (bar?.bottom ?? 0)).toBeCloseTo(6, 0);
});

test('where they lie over the words of an answer, they keep their box', async () => {
  setLook('paper', 'light');
  await render(
    talk(
      <Message from="assistant" actions={tools()} actionsPlace="over">
        <p>{words}</p>
      </Message>,
    ),
  );
  await userEvent.hover(find('.nd-message-body'));
  const { backgroundColor, borderTopWidth } = getComputedStyle(find('.nd-message-actions'));
  expect(borderTopWidth).toBe('1px');
  expect(backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
});
