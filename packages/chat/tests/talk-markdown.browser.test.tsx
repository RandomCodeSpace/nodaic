import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation } from '../src/components/talk.tsx';
import type { Entry } from '../src/components/talk-entries.ts';
import { markdown, markdownWith, type MarkdownRules } from '../src/markdown.ts';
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
    {
      kind: 'asked',
      id: 'asked',
      question: 'Keep the **old** `cache`?',
      answer: '*Yes*, `v1` [too](https://example.com)',
      opens: true,
    },
  ];
  await render(<Conversation entries={entries} format={markdownWith({ code })} />, { wrapper: Box });
  // A person wrote the answer, and its signs are words.
  const answer = document.querySelector('[data-id="asked"] .nd-talk-result');
  expect(answer?.textContent).toBe('Answer: *Yes*, `v1` [too](https://example.com)');
  expect(answer?.querySelector('a, em, code')).toBeNull();
  await expect.element(page.getByText('rm -rf build')).toBeVisible();
  expect(code).toHaveBeenCalledWith('claim.go', expect.objectContaining({ entry: entries[0] }));
  expect(code).toHaveBeenCalledWith('rm -rf build', expect.objectContaining({ entry: entries[1] }));
  // In a button, code and bold words keep their form, and no rule can make a link of them.
  const button = page.getByRole('button', { name: 'Keep the old cache?' });
  await expect.element(button.getByText('cache', { exact: true })).toHaveClass('nd-code');
  expect(button.element().querySelectorAll('strong, a, button')).toHaveLength(1);
  expect(code.mock.calls.some(([text]) => text === 'cache')).toBe(false);
  await expectNoFaults();
});

test('a line that opens has code and bold words, and a link is only its words', async () => {
  const text = 'Run `go test` **again** in [the project](https://example.com)';
  const talk: Entry[] = [
    { kind: 'line', id: 'line', text, opens: true },
    { kind: 'asked', id: 'asked', question: text, answer: 'Yes', opens: true },
  ];
  await render(<Conversation entries={talk} format={markdown} />, { wrapper: Box });
  for (const id of ['line', 'asked']) {
    const button = document.querySelector<HTMLElement>(`[data-id="${id}"] button`);
    expect(button?.innerText).toBe('Run go test again in the project');
    expect(button?.querySelector('code')?.textContent).toBe('go test');
    expect(button?.querySelector('strong')?.textContent).toBe('again');
    expect(button?.querySelector('a, button')).toBeNull();
  }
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
