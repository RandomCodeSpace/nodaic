// The work on far diagrams when the page goes away: a test environment takes `document` away while a timer still waits.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { findAhead, type AheadJob } from '../src/mermaid/ahead.ts';
import { enqueue } from '../src/mermaid/queue.ts';

const lost = vi.fn<(error: unknown) => void>();
const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

beforeEach(() => {
  lost.mockClear();
  process.on('unhandledRejection', lost);
  vi.stubGlobal('innerHeight', 800);
  vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn(), removeEventListener: vi.fn() });
});
afterEach(() => {
  process.off('unhandledRejection', lost);
  vi.unstubAllGlobals();
});

function jobOf(more: Partial<AheadJob> = {}): AheadJob {
  const element = { clientWidth: 600, getBoundingClientRect: () => ({ top: 2000, bottom: 2100 }) };
  return {
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the work reads only these two
    element: element as unknown as HTMLElement,
    text: 'flowchart LR\n a --> b',
    limits: { text: 50_000, nodes: 500, edges: 1000 } as AheadJob['limits'],
    bare: true,
    view: 'picture',
    viewFor: () => 'picture',
    done: vi.fn<AheadJob['done']>(),
    fail: vi.fn<AheadJob['fail']>(),
    ...more,
  };
}

test('ends without an error when the page is gone', async () => {
  const job = jobOf();
  const stop = findAhead(job);
  await wait(50);
  vi.unstubAllGlobals();
  await wait(700);
  expect(lost).not.toHaveBeenCalled();
  expect([job.done, job.fail].map((each) => vi.mocked(each).mock.calls)).toEqual([[], []]);
  stop();
});

test('a drawing near the view also ends without an error', async () => {
  enqueue(() => void vi.unstubAllGlobals());
  await wait(100);
  expect(lost).not.toHaveBeenCalled();
});

test('ends when nothing waits, and takes its listeners away', async () => {
  const remove = vi.fn<() => void>();
  vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn(), removeEventListener: remove });
  findAhead(jobOf())();
  await wait(700);
  expect(remove).toHaveBeenCalled();
  expect(lost).not.toHaveBeenCalled();
});
