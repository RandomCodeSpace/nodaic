import { Dot, Row, RowList } from '@nodaic/ui';
import { expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import type { Entry, StepEntry } from '../src/components/talk-entries.ts';
import { Conversation } from '../src/components/talk.tsx';
import './setup.ts';
import './talk.css';

const steps = (count: number): StepEntry[] =>
  Array.from({ length: count }, (_, at) => ({
    kind: 'step',
    id: `step ${String(at)}`,
    action: 'Run',
    subject: `job ${String(at)}`,
    state: 'running',
  }));

/** Each element that changes in this time. */
async function changedIn(root: Element, time: number): Promise<Set<Element>> {
  const changed = new Set<Element>();
  const watch = new MutationObserver((records) => {
    for (const { target } of records) {
      const element = target instanceof Element ? target : target.parentElement;
      if (element) changed.add(element);
    }
  });
  watch.observe(root, { subtree: true, childList: true, characterData: true, attributes: true });
  await new Promise((resolve) => void setTimeout(resolve, time));
  watch.disconnect();
  return changed;
}

test('with 60 agents, 20 steps and two turns that run, one mark moves', async () => {
  const entries: Entry[] = [
    { kind: 'turn', id: 'first', state: 'running' },
    ...steps(20),
    { kind: 'turn', id: 'last', state: 'running' },
  ];
  const { container } = await render(
    <>
      <RowList label="Agents">
        {Array.from({ length: 60 }, (_, at) => (
          <Row key={at} mark={<Dot tone="work" />} detail="Works">
            Agent {at}
          </Row>
        ))}
      </RowList>
      <Conversation entries={entries} />
    </>,
  );
  await expect.poll(() => document.querySelectorAll('.nd-talk-step').length).toBe(20);
  const [live, ...others] = document.querySelectorAll('.nd-spinner');
  expect(others).toEqual([]);
  expect(live?.closest('[data-id]')?.getAttribute('data-id')).toBe('last');
  // The other marks have the same form, size and color.
  live?.removeAttribute('data-dim');
  const looks = [live, ...document.querySelectorAll('.nd-dot')].map((mark) => {
    if (!mark) return '';
    const { width, paddingTop, borderRadius, backgroundColor, backgroundClip } = getComputedStyle(mark);
    return [width, paddingTop, borderRadius, backgroundColor, backgroundClip].join(' ');
  });
  expect(looks).toHaveLength(82);
  expect(new Set(looks)).toEqual(new Set([looks[0]]));
  live?.scrollIntoView();
  await changedIn(container, 300);
  expect([...(await changedIn(container, 1300))]).toEqual([live]);
  expect(document.getAnimations()).toEqual([]);
});
