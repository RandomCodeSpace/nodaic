// What each component costs, as numbers that are the same on each computer. `bench/README.md` explains them.
import { version } from 'react';
import { expect, test } from 'vitest';
import { commands, page, server } from 'vitest/browser';
import { compare, type Budget, type BudgetPage, type Counts } from '../../../bench/budget.ts';

declare module 'vitest/browser' {
  interface BrowserCommands {
    readBudgets: () => Promise<Budget>;
    writeBudgets: (components: Budget) => Promise<void>;
    budgetPage: () => Promise<{ script: string; style: string }>;
  }
}

const many = 20;

const wait = (time: number): Promise<void> => new Promise((done) => setTimeout(done, time));

/** A page of its own, with its own React and its own shared listeners. */
async function open(
  script: string,
  style: string,
): Promise<{ frame: HTMLIFrameElement; budget: BudgetPage }> {
  const frame = document.createElement('iframe');
  frame.width = '1000';
  frame.height = '600';
  // An observer of the view must see all of them.
  frame.setAttribute('style', 'position: fixed; inset: 0; border: 0');
  frame.srcdoc = `<!doctype html><html data-nd-look="paper" data-nd-scheme="light"><link rel="stylesheet" href="${style}"><body><script type="module" src="${script}"></script>`;
  await new Promise((done) => {
    frame.addEventListener('load', done, { once: true });
    document.body.append(frame);
  });
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- `budget-page.tsx` puts it there
  const { budget } = frame.contentWindow as unknown as { budget: BudgetPage };
  return { frame, budget };
}

/** The counts after the last change. */
async function settled(all: readonly { budget: BudgetPage }[]): Promise<Counts[]> {
  let last = '';
  for (let turn = 0; turn < 20; turn += 1) {
    await wait(100);
    const counts = all.map(({ budget }) => budget.count());
    const text = JSON.stringify(counts);
    if (text === last) return counts;
    last = text;
  }
  throw new Error('The number of elements, listeners or observers changes all the time.');
}

const round = (value: number): number => Math.round(value * 100) / 100;

test.runIf(server.browser === 'chromium' && !version.startsWith('18'))(
  'no component costs more than its budget, and nothing runs at rest',
  async () => {
    await page.viewport(1000, 600);
    const source = await commands.budgetPage();
    const script = URL.createObjectURL(new Blob([source.script], { type: 'text/javascript' }));
    const style = URL.createObjectURL(new Blob([source.style], { type: 'text/css' }));
    const first = await open(script, style);
    const { names, missing } = first.budget;
    first.frame.remove();
    expect(missing, 'Each component needs a form in `bench/forms.tsx`').toEqual([]);

    const found: Budget = {};
    const work: string[] = [];
    // All of them wait at the same time.
    const pages = await Promise.all(
      names.map(async (name) => Object.assign(await open(script, style), { name })),
    );
    const empty = pages.map(({ budget }) => budget.count());
    for (const { name, budget } of pages) budget.draw(name, 1);
    // Some code loads when the page has nothing to do. Until then, a few listeners more wait for a person.
    await Promise.all(
      pages.map(
        ({ frame }) =>
          new Promise<void>((done) => {
            frame.contentWindow?.requestIdleCallback(() => {
              done();
            });
          }),
      ),
    );
    const ones = await settled(pages);
    const onePieces = pages.map(({ budget }) => budget.pieces());
    for (const { name, budget } of pages) budget.draw(name, many);
    await wait(300);
    const all = await settled(pages);
    const manyPieces = pages.map(({ budget }) => budget.pieces());
    // On a slow computer, the last picture of a change can come late. What never ends comes in both times.
    const early: string[][] = [];
    for (const { budget } of pages) budget.rest();
    await wait(700);
    for (const { budget } of pages) {
      early.push(budget.work());
      budget.rest();
    }
    await wait(700);
    for (const [index, { name, budget }] of pages.entries()) {
      const both = budget.work().filter((what) => early[index]?.includes(what));
      work.push(...both.map((what) => `${name}: ${what}`));
      const [none, one, more] = [empty[index], ones[index], all[index]];
      if (!none || !one || !more) throw new Error(name);
      const next = (kind: keyof Counts): number => (more[kind] - one[kind]) / (many - 1);
      found[name] = {
        elements: round(next('elements')),
        listeners: round(next('listeners')),
        shared: round(one.listeners - none.listeners - next('listeners')),
        pieces: round(((manyPieces[index] ?? 0) - (onePieces[index] ?? 0)) / (many - 1)),
        observers: round(next('observers')),
        observed: round(next('observed')),
        // One read for all of them can come in the one run and not in the other.
        reads: Math.round(next('forced')),
      };
    }
    // One opening and one closing of each part above the page. In one of two turns, the browser can do its layout between two
    // steps for a different reason, so the lower number counts.
    for (let turn = 0; turn < 2; turn += 1) {
      const before = pages.map(({ budget }) => budget.count().forced);
      const opens = pages.map(({ budget }) => budget.press());
      // A tooltip waits before it opens.
      await wait(900);
      for (const { budget } of pages) if (budget.isOpen()) budget.leave();
      await wait(300);
      for (const [index, { name, budget }] of pages.entries()) {
        const line = found[name];
        const reads = budget.count().forced - (before[index] ?? 0);
        if (line && opens[index]) line['openReads'] = Math.min(reads, line['openReads'] ?? reads);
      }
    }
    // Each part is hidden for a time and shows again, as the last pages that an application keeps in an `Activity`.
    for (const { name, budget } of pages) budget.show(name, true);
    for (let turn = 0; turn < 2; turn += 1) {
      await wait(400);
      for (const { name, budget } of pages) budget.show(name, false);
      await wait(200);
      const before = pages.map(({ budget }) => budget.count().forced);
      for (const { name, budget } of pages) {
        budget.writes();
        budget.show(name, true);
      }
      // Longer than the 300 ms after which a part says that it waits.
      await wait(500);
      for (const [index, { name, budget }] of pages.entries()) {
        const line = found[name];
        if (!line) continue;
        const reads = budget.count().forced - (before[index] ?? 0);
        const writes = budget.writes().length;
        line['backReads'] = Math.min(reads, line['backReads'] ?? reads);
        line['backWrites'] = Math.min(writes, line['backWrites'] ?? writes);
      }
    }
    expect(work.toSorted(), 'Work at rest').toEqual([]);
    for (const { frame } of pages) frame.remove();
    if (import.meta.env['VITE_BUDGETS'] === 'write') await commands.writeBudgets(found);
    expect(compare(found, await commands.readBudgets())).toEqual([]);
  },
  60_000,
);
