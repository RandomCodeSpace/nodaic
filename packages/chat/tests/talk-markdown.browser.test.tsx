import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation } from '../src/components/talk.tsx';
import type { Entry } from '../src/components/talk-entries.ts';
import { markdownWith, type MarkdownRules } from '../src/markdown.ts';
import './talk.css';
import '../src/components/markdown.css';
import { expectNoFaults, setLook } from './setup.ts';

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

const words = 'The first worker claims all messages before the second one gets a turn. '.repeat(6);
const parts = ['The cause', 'The change', 'The tests', 'What is next', 'The end'];
const long = `Words before the first title.\n\n${parts.map((title) => `## ${title}\n\n${words}\n\n${words}\n\n${words}`).join('\n\n')}`;

/** The place of the last title of the first answer. */
const title = (): number | undefined =>
  page.getByRole('heading', { name: 'The end' }).elements()[0]?.getBoundingClientRect().top;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

test('a press on the index of a long answer goes to a title that is far from the view', async () => {
  await render(
    <Conversation
      entries={[
        { kind: 'answer', id: 'one', text: long },
        // The same text has the same names for its titles.
        { kind: 'answer', id: 'two', text: long },
      ]}
      format={markdownWith()}
    />,
    { wrapper: Box },
  );
  const view = document.querySelector<HTMLElement>('.nd-conversation-view');
  if (!view) throw new Error('No view');
  view.scrollTop = 0;
  await expect.poll(() => document.querySelector('a[href^="#"]')).not.toBeNull();
  const address = location.href;
  await page.getByRole('link', { name: 'The end' }).first().click();
  await expect.poll(title).toBeLessThan(view.getBoundingClientRect().top + 120);
  expect(title()).toBeGreaterThanOrEqual(view.getBoundingClientRect().top);
  expect(view.scrollTop).toBeLessThan(view.scrollHeight / 2);
  expect(location.href).toBe(address);
});

test('a rule gets the entry of its text, and news and questions have the form of the answers', async () => {
  const code = vi.fn<NonNullable<MarkdownRules['code']>>(() => ({ kind: 'link', onOpen: () => undefined }));
  const entries: Entry[] = [
    { kind: 'answer', id: 'answer', text: 'Look at `claim.go`.' },
    { kind: 'line', id: 'line', text: 'Stopped: you denied `rm -rf build`' },
    { kind: 'asked', id: 'asked', question: 'Keep the **old** cache?', answer: 'Yes, `v1` too', opens: true },
  ];
  await render(<Conversation entries={entries} format={markdownWith({ code })} />, { wrapper: Box });
  await expect.element(page.getByText('rm -rf build')).toBeVisible();
  expect(code.mock.calls).toContainEqual(['claim.go', { entry: entries[0] }]);
  expect(code.mock.calls).toContainEqual(['rm -rf build', { entry: entries[1] }]);
  // A button has only the words.
  await expect.element(page.getByRole('button', { name: 'Keep the old cache?' })).toBeVisible();
  await expectNoFaults();
});

test('a conversation that comes back shows its finished texts without a new drawing, also with own rules', async () => {
  const bold = vi.fn<NonNullable<MarkdownRules['bold']>>(() => undefined);
  const talk = (
    <Conversation
      entries={[{ kind: 'answer', id: 'answer', text: 'The **first** worker claims all messages.' }]}
      format={markdownWith({ bold })}
    />
  );
  const screen = await render(talk, { wrapper: Box });
  await expect.element(page.getByText('first', { exact: true })).toBeVisible();
  const drawn = bold.mock.calls.length;
  expect(drawn).toBeGreaterThan(0);
  await screen.rerender(<p>Another page</p>);
  await screen.rerender(talk);
  await expect.element(page.getByText('first', { exact: true })).toBeVisible();
  expect(bold).toHaveBeenCalledTimes(drawn);
});
