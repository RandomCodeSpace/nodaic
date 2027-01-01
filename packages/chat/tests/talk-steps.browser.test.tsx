import { CopyIcon, createTexts } from '@nodaic/ui';
import { StrictMode, type ReactElement, type ReactNode } from 'react';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Conversation } from '../src/components/talk.tsx';
import type { Entry, StepEntry } from '../src/components/talk-entries.ts';
import { ConversationSteps } from '../src/components/talk-steps.tsx';
import './talk.css';
import { expectNoFaults, setLook } from './setup.ts';

function Box({ children }: { children: ReactNode }): ReactElement {
  return (
    <StrictMode>
      <div className="talk-box">{children}</div>
    </StrictMode>
  );
}

const byId = (id: string): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-id="${id}"]`);
  if (!found) throw new Error(`No ${id}`);
  return found;
};
const part = (id: string, selector: string): HTMLElement => {
  const found = byId(id).querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`No ${selector} in ${id}`);
  return found;
};
const boxOf = (element: Element): DOMRect => element.getBoundingClientRect();
const wait = (time: number): Promise<void> => new Promise((done) => void setTimeout(done, time));
const step = (id: string, more?: Partial<StepEntry>): StepEntry => ({
  kind: 'step',
  id,
  action: 'Read',
  subject: `services/delivery/${id}.go`,
  ...more,
});
/** A turn that runs, with four steps. */
const turnFor = (length: number): Entry[] => [
  {
    kind: 'turn',
    id: 'turn',
    state: 'running',
    text: 'Tests',
    scale: { length },
    head: { text: '4 steps', from: '14:01', to: 'now', total: '10m' },
    steps: [
      step('first', { bar: { at: 0, took: 2500 }, took: 2500 }),
      step('fails', { bar: { at: 5000, took: 1000 }, state: 'failed', result: 'Exit 1', took: 1000 }),
      step('news', { bar: { at: 6000 }, quiet: true }),
      step('runs', { bar: { at: 7500 }, state: 'running', since: Date.now() }),
      step('waits', { state: 'waiting' }),
    ],
  },
];
const lane = (id: string): HTMLElement => part(id, '.nd-lane');
const color = (id: string, name: string): string => getComputedStyle(part(id, name)).color;
const said = (id: string): string => part(id, '.nd-talk-result').innerText;
const weight = (id: string): string => getComputedStyle(part(id, '.nd-talk-did')).fontWeight;

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(1000, 700);
});
afterEach(() => vi.restoreAllMocks());

describe('the steps of a conversation from data', () => {
  test('the subject is a target of its own, and the rest of the line opens the step', async () => {
    const onAction = vi.fn();
    const onOpenChange = vi.fn();
    const file = step('claim', { file: true, subjectOpens: true, opens: true, took: 1200 });
    const other = step('thread', { action: 'Asked', subject: 'Write the docs', subjectOpens: true });
    await render(
      <Conversation
        entries={[file, other]}
        detail={() => <p>All lines</p>}
        onAction={onAction}
        onOpenChange={onOpenChange}
      />,
      { wrapper: Box },
    );
    await page.getByRole('button', { name: 'services/delivery/claim.go', exact: true }).click();
    expect(onAction).toHaveBeenLastCalledWith('subject', file, expect.anything());
    await page.getByRole('button', { name: 'Write the docs' }).click();
    expect(onAction).toHaveBeenLastCalledWith('subject', other, expect.anything());
    expect(onOpenChange).not.toHaveBeenCalled();
    // The free place of the line, far from the words
    await userEvent.click(byId('claim'), { position: { x: 500, y: 12 } });
    expect(onOpenChange).toHaveBeenLastCalledWith(file, true);
    await expect.element(page.getByText('All lines')).toBeVisible();
    const title = page.getByRole('button', { name: 'Read services/delivery/claim.go' });
    await expect.element(title).toHaveAttribute('aria-expanded', 'true');
    await title.click();
    expect(onOpenChange).toHaveBeenLastCalledWith(file, false);
    expect(onAction).toHaveBeenCalledTimes(2);
    await expectNoFaults();
  });

  test('the subject can have an address and a tip, and only a normal press is for the application', async () => {
    const onAction = vi.fn();
    const path = '/home/ada/project/services/delivery/claim.go';
    const more = { file: true, subjectTitle: path };
    const file = step('claim', { ...more, subjectHref: '#claim', opens: true });
    const unsafe = step('unsafe', { ...more, subjectHref: 'javascript:alert(1)' });
    const inTurn: Entry = { kind: 'turn', id: 'turn', open: true, steps: [file, unsafe] };
    for (const list of [
      <Conversation key="list" entries={[inTurn]} onAction={onAction} />,
      <ConversationSteps key="steps" steps={[file, unsafe]} onAction={onAction} />,
    ]) {
      onAction.mockClear();
      const screen = await render(list, { wrapper: Box });
      const link = page.getByRole('link', { name: 'services/delivery/claim.go', exact: true });
      await expect.element(link).toHaveAttribute('title', path);
      const pressed: boolean[] = [];
      const last = (event: MouseEvent): void => {
        pressed.push(event.defaultPrevented);
        event.preventDefault();
      };
      document.addEventListener('click', last);
      await link.click();
      expect(onAction).toHaveBeenCalledExactlyOnceWith('subject', file, expect.anything());
      await link.click({ modifiers: ['ControlOrMeta'] });
      document.removeEventListener('click', last);
      expect(pressed).toEqual([true, false]);
      expect(onAction).toHaveBeenCalledOnce();
      expect(byId('unsafe').querySelector('a')).toBeNull();
      expect(byId('unsafe').querySelector('.nd-talk-path')?.getAttribute('title')).toBe(path);
      await expectNoFaults();
      await screen.unmount();
    }
  });

  test('the toolbar comes into the line, and a press in it does not open the step', async () => {
    const onAction = vi.fn();
    const onOpenChange = vi.fn();
    const one = step('one', { opens: true, took: 1200 });
    await render(
      <Conversation
        entries={[one, step('two')]}
        actions={({ id }) =>
          id === 'one' ? [{ value: 'copy', label: 'Copy the path', icon: <CopyIcon />, inRow: true }] : []
        }
        onAction={onAction}
        onOpenChange={onOpenChange}
      />,
      { wrapper: Box },
    );
    const { height } = boxOf(byId('one'));
    await userEvent.hover(byId('one'));
    await page.getByRole('button', { name: 'Copy the path' }).click();
    expect(onAction).toHaveBeenLastCalledWith('copy', one, expect.anything());
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(boxOf(byId('one')).height).toBe(height);
    // A line without actions has no button that opens an empty menu.
    await userEvent.hover(byId('two'));
    await expect.poll(() => byId('two').querySelector('.nd-row-tools')).not.toBeNull();
    expect(byId('two').querySelectorAll('.nd-row-tools button')).toHaveLength(0);
  });

  test('on a touch screen, each line with actions has a button that a person sees', async () => {
    const real = window.matchMedia.bind(window);
    vi.spyOn(window, 'matchMedia').mockImplementation((query) =>
      real(query === '(pointer: coarse)' ? 'all' : query),
    );
    const onAction = vi.fn();
    const onOpenChange = vi.fn();
    const one = step('one', { opens: true });
    const turn: Entry = { kind: 'turn', id: 'turn', took: 61_000 };
    await render(
      <Conversation
        entries={[one, step('two'), turn]}
        actions={({ id }) =>
          id === 'two'
            ? []
            : [
                { value: 'again', label: 'Try again', icon: <CopyIcon />, inRow: true },
                { value: 'copy', label: 'Copy the path' },
              ]
        }
        onAction={onAction}
        onOpenChange={onOpenChange}
      />,
      { wrapper: Box },
    );
    expect(byId('two').querySelector('button')).toBeNull();
    const more = part('one', '.nd-talk-more');
    expect(boxOf(more).width).toBeGreaterThanOrEqual(44);
    await userEvent.click(more);
    await page.getByRole('menuitem', { name: 'Copy the path' }).click();
    expect(onAction).toHaveBeenLastCalledWith('copy', one, expect.anything());
    expect(onOpenChange).not.toHaveBeenCalled();
    // The line of a turn has its most important actions as buttons.
    await userEvent.click(part('turn', '.nd-talk-quick button'));
    expect(onAction).toHaveBeenLastCalledWith('again', turn, expect.anything());
  });

  test('shows the newest line of a step that runs, and draws nothing else', async () => {
    const texts = createTexts();
    texts.set('log', 'Build\nok  services/queue 0.8s\n');
    const run = step('run', { action: 'Runs', state: 'running', below: texts.of('log'), opens: true });
    const screen = await render(<Conversation entries={[run, step('next')]} />, { wrapper: Box });
    const line = byId('run').nextElementSibling;
    if (!line) throw new Error('No line');
    expect(line.textContent).toBe('ok  services/queue 0.8s');
    const changed: Node[] = [];
    const observer = new MutationObserver((all) => {
      for (const { target } of all) if (target !== line && target.parentNode !== line) changed.push(target);
    });
    observer.observe(document.querySelector('.nd-talk-list') ?? document.body, {
      subtree: true,
      childList: true,
      characterData: true,
    });
    let writes = 0;
    const counter = new MutationObserver(() => {
      writes += 1;
    });
    counter.observe(line, { childList: true, subtree: true, characterData: true });
    for (let at = 0; at < 30; at += 1) {
      texts.append('log', `package ${String(at)}\n`);
      await wait(20);
    }
    await expect.poll(() => line.textContent).toBe('package 29');
    expect(changed).toEqual([]);
    expect(writes).toBeLessThan(12);
    // A program writes its progress again and again on one line.
    texts.append('log', '10 %\r20 %\r30 %');
    await expect.poll(() => line.textContent).toBe('30 %');
    texts.append('log', `\n${'x'.repeat(5000)}`);
    await expect.poll(() => line.textContent.length).toBeGreaterThan(1000);
    expect(boxOf(line).height).toBe(24);
    observer.disconnect();
    counter.disconnect();
    // An open step has its content, and a step at its end has no such line.
    await page.getByRole('button', { name: /^Runs/ }).click();
    expect(line.isConnected).toBe(false);
    await page.getByRole('button', { name: /^Runs/ }).click();
    const again = byId('run').nextElementSibling;
    expect(again?.className).toContain('nd-talk-below');
    await screen.rerender(<Conversation entries={[{ ...run, state: 'done' }, step('next')]} />);
    expect(again?.isConnected).toBe(false);
  });

  test('gives each step a bar on the scale of its turn', async () => {
    const screen = await render(<Conversation entries={turnFor(10_000)} />, { wrapper: Box });
    await page.getByRole('button', { name: /^Tests/ }).click();
    const bar = (id: string): [start: number, width: number] => {
      const style = getComputedStyle(lane(id), '::before');
      return [Number.parseFloat(style.insetInlineStart), Number.parseFloat(style.inlineSize)];
    };
    const room = lane('first').clientWidth;
    expect(room).toBe(176);
    const close = (id: string, at: number, took: number): void => {
      const [start, width] = bar(id);
      expect(start).toBeCloseTo(at * room, 0);
      expect(width).toBeCloseTo(took * room, 0);
    };
    close('first', 0, 0.25);
    close('fails', 0.5, 0.1);
    close('runs', 0.75, 0.25);
    expect(bar('news')[1]).toBe(3);
    expect(bar('waits')[1]).toBe(0);
    // All bars stand below each other, in a line of 30 px, with and without a time.
    const ids = ['first', 'fails', 'news', 'runs', 'waits'];
    expect(new Set(ids.map((id) => boxOf(lane(id)).left)).size).toBe(1);
    expect(new Set(ids.map((id) => boxOf(byId(id)).height))).toEqual(
      new Set([matchMedia('(pointer: coarse)').matches ? 44 : 30]),
    );
    expect(Number(weight('first'))).toBeGreaterThan(Number(weight('news')));
    await expect.element(page.getByText('14:01')).toBeVisible();
    await expectNoFaults();
    // A new length moves the bars, and no step draws again.
    const changed: Node[] = [];
    const observer = new MutationObserver((all) => {
      for (const { target } of all) changed.push(target);
    });
    for (const id of ids) observer.observe(byId(id), { subtree: true, childList: true, attributes: true });
    await screen.rerender(<Conversation entries={turnFor(20_000)} />);
    close('fails', 0.25, 0.05);
    observer.disconnect();
    expect(changed.filter((node) => !(node instanceof Element && node.matches('.nd-time')))).toEqual([]);
  });

  test('the first word has one rule in a list with bars and in one without them', async () => {
    for (const scale of [undefined, { length: 10_000 }]) {
      const [turn] = turnFor(10_000);
      const screen = await render(
        <Conversation entries={turn?.kind === 'turn' ? [{ ...turn, scale, open: true }] : []} />,
        { wrapper: Box },
      );
      expect(Number(weight('first'))).toBeGreaterThan(Number(weight('news')));
      expect(weight('runs')).toBe(weight('first'));
      expect(color('runs', '.nd-talk-did')).not.toBe(color('runs', '.nd-talk-title'));
      expect(color('first', '.nd-talk-did')).toBe(color('first', '.nd-talk-title'));
      await screen.unmount();
    }
  });

  test('a result says what failed in red, and has the changed lines in green and red', async () => {
    const results = [
      step('test', { result: '14 passed', failed: '1 failed', opens: true }),
      step('edit', { added: 1204, removed: 3 }),
      step('both', { state: 'failed', removed: 3 }),
    ];
    await render(<Conversation entries={results} />, { wrapper: Box });
    expect(said('test')).toBe('14 passed, 1 failed');
    expect(color('test', '.nd-talk-failed')).not.toBe(color('test', '.nd-talk-result'));
    expect(said('edit')).toContain('+1,204');
    expect(color('edit', '.nd-diff-plus')).not.toBe(color('edit', '.nd-diff-minus'));
    // The mark is red, and a screen reader hears it.
    expect(byId('both').textContent).toContain('Failed');
    await expectNoFaults();
  });

  test('what failed stays in view beside a long title', async () => {
    await page.viewport(760, 700);
    const long = step('long', {
      subject: 'go test ./services/delivery/... -run TestClaimFair -count 20 -race -timeout 10m -v',
      result: '14 passed',
      failed: '1 failed',
      bar: { at: 0, took: 5 },
    });
    const turn: Entry = { kind: 'turn', id: 'turn', open: true, scale: { length: 10 }, steps: [long] };
    await render(<Conversation entries={[turn]} />, { wrapper: Box });
    const [result, failed] = [part('long', '.nd-talk-result'), part('long', '.nd-talk-failed')];
    expect(boxOf(failed).right).toBeLessThanOrEqual(boxOf(result).right + 0.5);
    expect(result.scrollWidth).toBeLessThanOrEqual(result.clientWidth);
  });

  test('an icon of an application has the size, the space and the color of our own', async () => {
    const icon = (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
        <path d="M4 17l6-6-6-6" />
      </svg>
    );
    await render(
      <Conversation
        entries={[
          step('own', { icon: <CopyIcon /> }),
          step('foreign', { icon }),
          step('fails', { icon, state: 'failed' }),
          step('none'),
        ]}
      />,
      { wrapper: Box },
    );
    const start = (id: string): number => boxOf(part(id, '.nd-talk-title')).left - boxOf(byId(id)).left;
    expect(['own', 'foreign', 'fails', 'none'].map(start)).toEqual([24, 24, 24, 24]);
    const svg = part('foreign', 'svg');
    expect([boxOf(svg).width, boxOf(svg).height]).toEqual([14, 14]);
    const ink = (id: string): string => getComputedStyle(part(id, 'svg, .nd-icon')).color;
    expect(ink('foreign')).toBe(ink('own'));
    expect(ink('fails')).not.toBe(ink('own'));
    // The line between two marks touches none of them.
    const line = getComputedStyle(byId('fails'), '::before');
    const top = Number.parseFloat(line.insetBlockStart);
    expect(top).toBeGreaterThanOrEqual((14 - boxOf(byId('fails')).height) / 2);
    expect(top + Number.parseFloat(line.blockSize)).toBeLessThanOrEqual(
      (boxOf(byId('fails')).height - 14) / 2,
    );
  });

  test('has the spaces of a conversation', async () => {
    const text = 'The queue is empty now.';
    const talk: Entry[] = [
      { kind: 'user', id: 'one', text: 'Check it.' },
      { kind: 'answer', id: 'first', text },
      { kind: 'answer', id: 'second', text },
      { kind: 'turn', id: 'turn', took: 61_000 },
      { kind: 'user', id: 'two', text: 'And now? '.repeat(100) },
    ];
    await render(<Conversation entries={talk} width="full" />, { wrapper: Box });
    const card = boxOf(part('one', '.nd-talk-card'));
    const [first, second] = [...document.querySelectorAll('.nd-talk-words > *')].map(boxOf);
    const turn = boxOf(byId('turn'));
    const next = boxOf(part('two', '.nd-talk-card'));
    if (!first || !second) throw new Error('No words');
    expect(card.top - boxOf(document.querySelector('.nd-conversation-view') ?? document.body).top).toBe(20);
    expect(first.top - card.bottom).toBeCloseTo(18, 0);
    expect(second.top - first.bottom).toBeCloseTo(21, 0);
    expect(turn.top - second.bottom).toBeCloseTo(12, 0);
    expect(next.top - turn.bottom).toBeCloseTo(38, 0);
    expect(next.width).toBe(648);
  });

  test('on a phone, a line without a result has its words in the middle', async () => {
    await page.viewport(390, 700);
    await render(
      <Conversation entries={[step('short'), step('long', { state: 'failed', result: 'Exit 1' })]} />,
      { wrapper: Box },
    );
    const middle = (element: Element): number => boxOf(element).top + boxOf(element).height / 2;
    expect([boxOf(byId('short')).height, boxOf(byId('long')).height]).toEqual([44, 44]);
    expect(middle(part('short', '.nd-talk-title'))).toBeCloseTo(middle(byId('short')), -0.5);
    expect(boxOf(part('long', '.nd-talk-result')).top).toBeGreaterThanOrEqual(
      boxOf(part('long', '.nd-talk-title')).bottom - 1,
    );
  });
});
