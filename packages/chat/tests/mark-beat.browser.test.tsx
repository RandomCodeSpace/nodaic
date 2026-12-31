import type { ReactElement } from 'react';
import { afterEach, expect, test } from 'vitest';
import { render } from 'vitest-browser-react';
import { Dot, ScrollArea, Spinner } from '@nodaic/ui';
import { beatState } from '../../ui/src/components/mark-beat.ts';
import { Message } from '../src/index.ts';
import { setLook } from './setup.ts';

const marks: ReactElement = (
  <ScrollArea label="Work">
    <Spinner label="Loads" />
    <Spinner label="Writes" kind="dots" />
    <Dot label="Works" busy />
    <Message from="assistant" state="waiting" />
  </ScrollArea>
);
const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));
const moving = (): CSSAnimation[] =>
  document
    .getAnimations()
    .filter((each): each is CSSAnimation => each instanceof CSSAnimation)
    .filter(({ effect }) => effect?.getTiming().iterations === Infinity);
const setMotion = (motion: string): void => {
  document.documentElement.dataset['ndMotion'] = motion;
};

afterEach(() => {
  delete document.documentElement.dataset['ndMotion'];
});

test('with steps, one timer moves all marks, and no animation runs', async () => {
  setLook('paper', 'light');
  setMotion('steps');
  const screen = await render(marks);
  // The spinner, three points, the dot and the stop. The last point starts after 0.8 s.
  await expect.poll(() => beatState(), { timeout: 3000 }).toEqual({ marks: 6, running: true });
  const all = moving();
  expect(all).toHaveLength(6);
  expect(all.map(({ playState }) => playState)).toEqual(all.map(() => 'paused'));
  const before = all.map(({ currentTime }) => Number(currentTime));
  await wait(900);
  all.forEach(({ currentTime }, at) => expect(Number(currentTime)).toBeGreaterThan(before[at] ?? 0));
  // Nothing stays when the work is done.
  await screen.unmount();
  await expect.poll(() => beatState(), { timeout: 2000 }).toEqual({ marks: 0, running: false });
});

test('the marks run again when the person wants the complete movement', async () => {
  setMotion('steps');
  await render(marks);
  await expect.poll(() => beatState().marks, { timeout: 3000 }).toBe(6);
  setMotion('full');
  await expect.poll(() => beatState(), { timeout: 2000 }).toEqual({ marks: 0, running: false });
  expect(moving().every(({ playState }) => playState === 'running')).toBe(true);
});

test.each(['full', 'less', 'none'])('it does nothing in the mode %s', async (motion) => {
  setMotion(motion);
  await render(marks);
  await wait(1000);
  expect(beatState()).toEqual({ marks: 0, running: false });
  expect(moving().every(({ playState }) => playState === 'running')).toBe(true);
});
