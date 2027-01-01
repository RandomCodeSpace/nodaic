import { CopyIcon, createTexts } from '@nodaic/ui';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation, type ConversationControl } from '../src/components/talk.tsx';
import type { Entry, OwnEntry, StepEntry } from '../src/components/talk-entries.ts';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

const words = 'The first worker claims all messages before the second one gets a turn. ';
const steps = (from: string, count: number): StepEntry[] =>
  Array.from({ length: count }, (_, at) => ({
    kind: 'step',
    id: `${from} step ${String(at)}`,
    action: at % 2 ? 'Read' : 'Run',
    subject:
      at % 2 ? `services/delivery/internal/queue/claim_${String(at)}.go` : 'go test ./services/delivery/...',
    code: true,
    took: 1200 * (at + 1),
  }));
/** A turn: the words of the person, two steps, an answer with some paragraphs, and its result. */
const turn = (at: number): Entry[] => {
  const id = `t${String(at)}`;
  return [
    { kind: 'user', id: `${id} user`, text: `Question ${String(at)}. ${words.repeat(at % 3)}` },
    ...steps(id, 2),
    {
      kind: 'answer',
      id: `${id} answer`,
      text: Array.from({ length: 1 + (at % 5) }, (_, part) => words.repeat(1 + ((at + part) % 4))).join(
        '\n\n',
      ),
    },
    {
      kind: 'turn',
      id: `${id} turn`,
      text: '18 min, 4 steps',
      steps: steps(`${id} turn`, 4),
      parts: [
        { id: 'tests', text: '214 tests pass', tone: 'success', opens: true },
        { id: 'files', text: '3 files', added: 566, removed: 179 },
      ],
    },
  ];
};
const turns = (from: number, to: number): Entry[] =>
  Array.from({ length: to - from }, (_, at) => turn(from + at)).flat();

const view = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-conversation-view');
  if (!found) throw new Error('No view');
  return found;
};
const list = (): HTMLElement => {
  const found = document.querySelector<HTMLElement>('.nd-talk-list');
  if (!found) throw new Error('No list');
  return found;
};
const wordsOf = (name: string): string[] => [...(CSS.highlights.get(name) ?? [])].map(String);
const tools = (): Element[] => [...document.querySelectorAll('.nd-row-tools')];
const byId = (id: string): HTMLElement | null => document.querySelector(`[data-id="${id}"]`);
const topOf = (element: Element | null): number =>
  (element?.getBoundingClientRect().top ?? Number.NaN) - view().getBoundingClientRect().top;
const toGo = (): number => view().scrollHeight - view().scrollTop - view().clientHeight;
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
const rest = (): Promise<void> => wait(300);
const turnWheel = (y: number): Promise<void> => userEvent.wheel(view(), { delta: { y } });

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});

describe('a conversation from data', () => {
  test('the boxes around it do not get the height of its content', async () => {
    await render(
      <div
        data-testid="around"
        ref={(element) => {
          element?.style.setProperty('position', 'relative');
          element?.style.setProperty('overflow', 'auto');
          element?.style.setProperty('height', '500px');
        }}
      >
        <div
          ref={(element) => {
            element?.style.setProperty('height', '100%');
            element?.style.setProperty('display', 'grid');
          }}
        >
          <Conversation
            entries={turns(0, 20)}
            actions={() => [{ value: 'copy', label: 'Copy', icon: <CopyIcon /> }]}
          />
        </div>
      </div>,
    );
    const around = page.getByTestId('around').element();
    await expect.poll(() => view().scrollHeight).toBeGreaterThan(1500);
    view().scrollTo(0, 0);
    await expect.poll(() => view().scrollTop).toBeLessThan(10);
    // Text for a screen reader has a place in the list, so it moves with it.
    expect(around.scrollHeight).toBe(around.clientHeight);
    for (const part of view().querySelectorAll<HTMLElement>('.nd-hidden, .nd-talk-more'))
      expect(view().contains(part.offsetParent)).toBe(true);
  });

  test('has only what is near the view in the page, and starts at its end', async () => {
    await render(<Conversation entries={turns(0, 600)} />, { wrapper: Box });
    await rest();
    expect(byId('t599 turn')).not.toBeNull();
    expect(toGo()).toBeLessThan(2);
    expect(list().querySelectorAll('*').length).toBeLessThan(500);
    expect(view().scrollHeight).toBeGreaterThan(600 * 200);
    await turnWheel(-3000);
    await expect.poll(toGo).toBeGreaterThan(2500);
  });

  test('new objects with the same values change nothing in the page', async () => {
    const drawOwn = vi.fn((entry: Entry) => <p>{entry.id}</p>);
    const talk = (): ReactElement => {
      const chart: OwnEntry = { kind: 'own', id: 'chart', height: 30 };
      return <Conversation entries={[...turns(0, 20), chart]} own={(entry) => drawOwn(entry)} />;
    };
    const screen = await render(talk(), { wrapper: Box });
    await rest();
    const drawn = drawOwn.mock.calls.length;
    const changes: string[] = [];
    const observer = new MutationObserver((all) => {
      for (const { type, attributeName, target } of all)
        // The mark of the scroll bar goes away after a moment, and the box then knows its last place.
        if (target !== view() || !/^(?:data-nd-scrolls|style)$/.test(attributeName ?? ''))
          changes.push(`${type} ${attributeName ?? ''} ${target.parentElement?.className ?? ''}`);
    });
    observer.observe(view(), { subtree: true, childList: true, attributes: true, characterData: true });
    await screen.rerender(talk());
    await rest();
    expect(changes).toEqual([]);
    expect(drawOwn).toHaveBeenCalledTimes(drawn);
    observer.disconnect();
  });

  test('an answer that grows changes only its last block, and the list follows it', async () => {
    const texts = createTexts();
    texts.set('live', 'The first paragraph.\n\nThe second');
    const entries: Entry[] = [...turns(0, 30), { kind: 'answer', id: 'live', text: texts.of('live') }];
    await render(<Conversation entries={entries} />, { wrapper: Box });
    await rest();
    const blocks = (): Element[] => [...(list().lastElementChild?.querySelectorAll('.nd-typed') ?? [])];
    expect(blocks().map((one) => one.textContent)).toEqual(['The first paragraph.', 'The second']);
    const [first, second] = blocks();
    const changed = new Set<Node>();
    const observer = new MutationObserver((all) => {
      for (const { target } of all) changed.add(target);
    });
    observer.observe(list(), { subtree: true, childList: true, characterData: true });
    for (let at = 0; at < 30; at += 1) {
      texts.append('live', ` and word ${String(at)}`);
      await wait(20);
    }
    await wait(400);
    expect(second?.textContent).toMatch(/word 29$/);
    // A test can end in one picture with the text of the same element only.
    expect([...changed].every((node) => second?.contains(node))).toBe(true);
    expect(toGo()).toBeLessThan(2);
    texts.append('live', `\n\n${words.repeat(20)}`);
    texts.end('live');
    await rest();
    expect(blocks()).toHaveLength(3);
    expect([blocks()[0], blocks()[1]]).toEqual([first, second]);
    expect(toGo()).toBeLessThan(2);
    observer.disconnect();
  });

  test('a reader who goes up stays there while an answer grows', async () => {
    const texts = createTexts();
    texts.set('live', 'Start.');
    const entries: Entry[] = [...turns(0, 30), { kind: 'answer', id: 'live', text: texts.of('live') }];
    await render(<Conversation entries={entries} />, { wrapper: Box });
    await rest();
    await turnWheel(-120);
    await rest();
    const place = view().scrollTop;
    for (let at = 0; at < 10; at += 1) {
      texts.append('live', `\n\n${words.repeat(3)}`);
      await wait(60);
    }
    await rest();
    expect(view().scrollTop).toBeCloseTo(place, 0);
    await page.getByRole('button', { name: 'Go to the newest message' }).click();
    await rest();
    expect(toGo()).toBeLessThan(2);
    expect(document.activeElement).toBe(view());
    await expect
      .element(page.getByRole('button', { name: 'Go to the newest message' }))
      .not.toBeInTheDocument();
  });

  test('an answer that grows does not move the text that a person selects', async () => {
    const texts = createTexts();
    texts.set('live', 'Start.');
    const entries: Entry[] = [...turns(0, 30), { kind: 'answer', id: 'live', text: texts.of('live') }];
    await render(<Conversation entries={entries} />, { wrapper: Box });
    await rest();
    // Before the answer that grows and the line of the turn
    const answer = list().children[list().children.length - 3];
    if (!answer?.textContent.includes('The first worker')) throw new Error('No answer');
    const top = topOf(answer);
    getSelection()?.selectAllChildren(answer);
    const chosen = String(getSelection());
    const grow = async (): Promise<void> => {
      for (let at = 0; at < 10; at += 1) {
        texts.append('live', `\n\n${words.repeat(3)}`);
        await wait(40);
      }
      await rest();
    };
    await grow();
    expect(topOf(answer)).toBeCloseTo(top, 0);
    expect(String(getSelection())).toBe(chosen);
    // The button is there, and the list then follows its end also with the selection.
    await page.getByRole('button', { name: 'Go to the newest message' }).click();
    await grow();
    expect(toGo()).toBeLessThan(2);
    getSelection()?.removeAllRanges();
    await grow();
    // A selection that goes brings the list to its end, and so does the text after a press on the answer.
    const live = list().lastElementChild;
    if (!live) throw new Error('No answer');
    getSelection()?.selectAllChildren(live);
    await grow();
    expect(toGo()).toBeGreaterThan(100);
    getSelection()?.removeAllRanges();
    await expect.poll(toGo).toBeLessThan(2);
    const last = [...live.querySelectorAll('p')].at(-1) ?? live;
    await userEvent.click(last, { position: { x: 60, y: 10 } });
    await grow();
    expect(toGo()).toBeLessThan(2);
  });

  test('steps open below their line, also steps in steps, and the line stays in its place', async () => {
    const agent: StepEntry = {
      kind: 'step',
      id: 'agent',
      action: 'Agent',
      subject: 'Check the callers',
      steps: steps('agent', 300),
    };
    const run: StepEntry = {
      kind: 'step',
      id: 'run',
      action: 'Run',
      subject: 'go test',
      state: 'failed',
      opens: true,
    };
    const onOpenChange = vi.fn();
    await render(
      <Conversation
        entries={[...turns(0, 5), agent, run, ...turns(6, 12)]}
        detail={(entry) => <pre>Output of {entry.id}</pre>}
        onOpenChange={onOpenChange}
      />,
      { wrapper: Box },
    );
    await rest();
    view().scrollTop = 0;
    await rest();
    while (!byId('run')) {
      await turnWheel(400);
      await rest();
    }
    byId('run')?.scrollIntoView({ block: 'center' });
    await rest();
    const button = page.getByRole('button', { name: /^Run go test Failed/ });
    await expect.element(button).toHaveAttribute('aria-expanded', 'false');
    let top = topOf(byId('run'));
    await button.click();
    await rest();
    await expect.element(page.getByText('Output of run')).toBeVisible();
    expect(topOf(byId('run'))).toBeCloseTo(top, 0);
    expect(onOpenChange).toHaveBeenLastCalledWith(run, true);
    top = topOf(byId('agent'));
    byId('agent')?.click();
    await rest();
    expect(topOf(byId('agent'))).toBeCloseTo(top, 0);
    // The engine has not all of the 300 steps in the page.
    expect(document.querySelectorAll('[data-id^="agent step"]').length).toBeGreaterThan(5);
    expect(document.querySelectorAll('[data-id^="agent step"]').length).toBeLessThan(120);
    expect(byId('agent step 0')?.dataset['depth']).toBe('1');
    byId('agent')?.click();
    await rest();
    expect(document.querySelectorAll('[data-id^="agent step"]')).toHaveLength(0);
    expect(topOf(byId('agent'))).toBeCloseTo(top, 0);
  });

  test('each press comes to the application with its entry', async () => {
    const onAction = vi.fn();
    const failed: Entry = {
      kind: 'user',
      id: 'failed',
      text: 'Go on',
      state: 'failed',
      files: [{ id: 'file 1', name: 'plan.md', detail: '2 kB' }],
      fix: { value: 'again', label: 'Send again' },
    };
    await render(<Conversation entries={[...turns(0, 1), failed]} onAction={onAction} />, { wrapper: Box });
    await page.getByRole('button', { name: '214 tests pass' }).click();
    expect(onAction.mock.lastCall?.[0]).toBe('tests');
    expect(onAction.mock.lastCall?.[1]).toMatchObject({ id: 't0 turn' });
    await page.getByRole('button', { name: 'Send again' }).click();
    expect(onAction).toHaveBeenLastCalledWith('again', failed, expect.anything());
    await page.getByRole('button', { name: 'plan.md 2 kB' }).click();
    expect(onAction).toHaveBeenLastCalledWith('file 1', failed, expect.anything());
    expect(byId('failed')?.textContent).toContain('This message failed.');
    await expectNoFaults();
  });

  test('finds words in all entries, and marks words of an answer', async () => {
    const control: { current: ConversationControl | null } = { current: null };
    const onAction = vi.fn();
    const entries: Entry[] = [
      { kind: 'user', id: 'first', text: 'Is the memory higher?' },
      ...turns(0, 100),
      {
        kind: 'answer',
        id: 'last',
        text: 'All tests pass and the memory is higher.',
        marks: [{ id: 'claim', words: 'the memory is higher' }],
      },
    ];
    await render(<Conversation entries={entries} control={control} onAction={onAction} />, { wrapper: Box });
    await rest();
    // Firefox before 140 has no highlights.
    if ('highlights' in CSS) expect(wordsOf('nd-claim')).toEqual(['the memory is higher']);
    expect(control.current?.find('MEMORY')).toEqual({ count: 2, at: 2 });
    expect(control.current?.findNext(1)).toEqual({ count: 2, at: 1 });
    await rest();
    expect(topOf(byId('first'))).toBeGreaterThanOrEqual(0);
    if ('highlights' in CSS) expect(wordsOf('nd-found-current')).toEqual(['memory']);
    expect(control.current?.find('not there')).toEqual({ count: 0, at: 0 });
    control.current?.find('');
    if ('highlights' in CSS) expect(CSS.highlights.has('nd-found')).toBe(false);
    control.current?.toEnd();
    await rest();
    if (!('highlights' in CSS)) return;
    const [claim] = CSS.highlights.get('nd-claim') ?? [];
    const box = claim instanceof Range ? claim.getBoundingClientRect() : undefined;
    const last = list().lastElementChild?.getBoundingClientRect();
    if (!box || !last) throw new Error('No claim');
    await userEvent.click(list().lastElementChild ?? list(), {
      position: { x: box.x - last.x + 10, y: box.y - last.y + 5 },
    });
    expect(onAction).toHaveBeenLastCalledWith('claim', entries.at(-1), expect.anything());
  });

  test('one toolbar and one menu serve all entries', async () => {
    const onAction = vi.fn();
    const actions = vi.fn((entry: Entry) => [
      {
        value: 'copy',
        label: 'Copy the text',
        icon: <CopyIcon />,
        inRow: true,
        copies: `Text of ${entry.id}`,
      },
      { value: 'edit', label: 'Edit', off: entry.id === 't1 user' ? undefined : 'The turn still runs.' },
      { value: 'remove', label: 'Remove', danger: true },
    ]);
    await render(<Conversation entries={turns(0, 2)} actions={actions} onAction={onAction} />, {
      wrapper: Box,
    });
    await rest();
    // Only what is near the view is asked for: a line without actions has no button for them.
    const near = new Set(actions.mock.calls.map(([{ id }]) => id));
    expect([...near].every((id) => byId(id) !== null || id.endsWith('answer'))).toBe(true);
    expect(tools()).toHaveLength(0);
    const message = byId('t1 user');
    if (!message) throw new Error('No message');
    const height = message.offsetHeight;
    await userEvent.hover(message);
    await expect.poll(() => tools().map((one) => one.parentElement)).toEqual([message]);
    expect(message.offsetHeight).toBe(height);
    await page.getByRole('button', { name: 'Copy the text' }).click();
    await expect.element(page.getByRole('button', { name: 'Copied' })).toBeVisible();
    const turnLine = byId('t1 turn');
    if (!turnLine) throw new Error('No line');
    await userEvent.hover(turnLine);
    await expect.poll(() => tools().map((one) => one.parentElement)).toEqual([turnLine]);
    await userEvent.click(message, { button: 'right' });
    await expect.element(page.getByRole('menu')).toBeVisible();
    await page.getByRole('menuitem', { name: 'Remove' }).click();
    expect(onAction).toHaveBeenLastCalledWith(
      'remove',
      expect.objectContaining({ id: 't1 user' }),
      expect.anything(),
    );
    // A step has the menu too.
    const step = byId('t1 step 0');
    if (!step) throw new Error('No step');
    await userEvent.click(step, { button: 'right' });
    await expect
      .element(page.getByRole('menuitem', { name: 'Edit' }))
      .toHaveAttribute('aria-disabled', 'true');
    await userEvent.keyboard('{Escape}');
    await expect.element(page.getByRole('menu')).not.toBeInTheDocument();
    await expectNoFaults();
  });

  test('loads older entries near the start one time, and the text stays', async () => {
    const onLoad = vi.fn();
    const older = { state: 'more', onLoad } as const;
    const screen = await render(<Conversation entries={turns(40, 60)} older={older} />, { wrapper: Box });
    await rest();
    expect(onLoad).not.toHaveBeenCalled();
    while (onLoad.mock.calls.length === 0) {
      await turnWheel(-900);
      await rest();
    }
    expect(onLoad).toHaveBeenCalledTimes(1);
    const first = byId('t41 user');
    const top = topOf(first);
    await screen.rerender(<Conversation entries={turns(40, 60)} older={{ state: 'loading', onLoad }} />);
    await rest();
    await screen.rerender(<Conversation entries={turns(10, 60)} older={older} />);
    await rest();
    expect(byId('t41 user')).toBe(first);
    expect(topOf(first)).toBeCloseTo(top, 0);
    expect(onLoad).toHaveBeenCalledTimes(1);
  });

  test('comes back to its place with the same entries open, and goes to an entry', async () => {
    const control: { current: ConversationControl | null } = { current: null };
    const talk = <Conversation memory="one" control={control} entries={turns(0, 200)} />;
    const screen = await render(talk, { wrapper: Box });
    await rest();
    expect(control.current?.goTo('not there')).toBe(false);
    expect(control.current?.goTo('t50 turn')).toBe(true);
    await rest();
    const top = topOf(byId('t50 turn'));
    expect(top).toBeGreaterThan(0);
    expect(top).toBeLessThan(120);
    byId('t50 turn')?.querySelector('button')?.click();
    await rest();
    expect(byId('t50 turn step 3')).not.toBeNull();
    await screen.rerender(<p>Another page</p>);
    await screen.rerender(talk);
    await rest();
    expect(topOf(byId('t50 turn'))).toBeCloseTo(top, 0);
    expect(byId('t50 turn step 3')).not.toBeNull();
  });
});
