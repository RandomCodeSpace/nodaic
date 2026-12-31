// Two lists with the same `memory` are in the page, and one of them is hidden: the reader goes on in the other one.
import * as React from 'react';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { Rows, type RowItem } from '../src/index.ts';
import './rows.css';
import { onlyOwnPointer } from './own-pointer.ts';
import { setLook } from './setup.ts';

const { Activity }: Partial<typeof React> = { ...React };
const nothing = (): void => undefined;
const pictures = async (count: number): Promise<void> => {
  for (let at = 0; at < count; at += 1) await new Promise(requestAnimationFrame);
};
/** The list tells its place 150 ms after the last scroll. */
const rest = async (): Promise<void> => {
  await new Promise((done) => {
    setTimeout(done, 260);
  });
  await pictures(2);
};

type Way = 'hidden' | 'Activity';
type Which = 'one' | 'two';
/** The rows of the first list are higher. */
const rowsOf = (which: Which, from: number): RowItem[] =>
  Array.from({ length: 200 - from }, (_, at) => ({
    id: `r${String(at + from)}`,
    title: `Row ${String(at + from)}`,
    detail: which === 'one' ? 'Two lines' : undefined,
  }));

function Both({
  way,
  shown,
  from = 0,
  memory,
}: {
  way: Way;
  shown: Which;
  from?: number;
  memory: string | undefined;
}): ReactElement {
  return (
    <>
      {(['one', 'two'] as const).map((which) => {
        const list = (
          <div className="rows-box" data-testid={which}>
            <Rows label={which} rows={rowsOf(which, from)} onOpen={nothing} memory={memory} />
          </div>
        );
        if (way === 'Activity' && Activity)
          return (
            <Activity key={which} mode={shown === which ? 'visible' : 'hidden'}>
              {list}
            </Activity>
          );
        return (
          <div key={which} hidden={shown !== which}>
            {list}
          </div>
        );
      })}
    </>
  );
}

const viewOf = (which: Which): HTMLElement => {
  const found = document.querySelector<HTMLElement>(`[data-testid="${which}"] .nd-items`);
  if (!found) throw new Error(`No ${which}`);
  return found;
};
/** The first row that a person sees, and how much of it is above the view. */
const placeOf = (which: Which): [title: string, above: number] => {
  const view = viewOf(which);
  const { top } = view.getBoundingClientRect();
  const row = [...view.querySelectorAll('.nd-items-row')].find(
    (each) => each.getBoundingClientRect().bottom > top + 0.5,
  );
  return [
    /Row \d+/.exec(row?.textContent ?? '')?.[0] ?? '',
    Math.round(top - (row?.getBoundingClientRect().top ?? 0)),
  ];
};

beforeEach(async () => {
  onlyOwnPointer('pointerover');
  setLook('paper', 'light');
  await page.viewport(600, 700);
});

const ways: Way[] = Activity === undefined ? ['hidden'] : ['hidden', 'Activity'];
describe.each(ways)('two lists with one memory, hidden with %s', (way) => {
  test('the one that shows again stands where the reader went in the other one', async () => {
    const memory = `both ${way}`;
    const both = (shown: Which): ReactElement => <Both way={way} shown={shown} memory={memory} />;
    const screen = await render(both('one'));
    await rest();
    viewOf('one').scrollTop = 2010;
    await rest();
    const first = placeOf('one');
    await screen.rerender(both('two'));
    await pictures(2);
    expect(placeOf('two')).toEqual(first);
    viewOf('two').scrollTop = 4010;
    await rest();
    const second = placeOf('two');
    expect(second[0]).not.toBe(first[0]);
    await screen.rerender(both('one'));
    await pictures(1);
    expect(placeOf('one')).toEqual(second);
    // Nobody moved, so nothing changes.
    await rest();
    await screen.rerender(both('two'));
    await pictures(2);
    expect(placeOf('two')).toEqual(second);
    // The last list that a person moved counts, also if they went away before it rested.
    viewOf('two').scrollTop = 700;
    await rest();
    const last = placeOf('two');
    await screen.rerender(both('one'));
    await pictures(2);
    expect(placeOf('one')).toEqual(last);
  });

  test('at the start, the other one is at its start too, and new rows are in view', async () => {
    const memory = `start ${way}`;
    const both = (shown: Which, from: number): ReactElement => (
      <Both way={way} shown={shown} from={from} memory={memory} />
    );
    const screen = await render(both('one', 5));
    await rest();
    viewOf('one').scrollTop = 2010;
    await rest();
    await screen.rerender(both('two', 5));
    await rest();
    viewOf('two').scrollTop = 0;
    await rest();
    await screen.rerender(both('one', 3));
    await pictures(2);
    expect(viewOf('one').scrollTop).toBe(0);
    expect(placeOf('one')[0]).toBe('Row 3');
    await screen.rerender(both('two', 0));
    await pictures(2);
    expect(viewOf('two').scrollTop).toBe(0);
    expect(placeOf('two')[0]).toBe('Row 0');
  });

  test('without a memory, each one keeps its own place', async () => {
    const screen = await render(<Both way={way} shown="one" memory={undefined} />);
    await rest();
    viewOf('one').scrollTop = 2010;
    await rest();
    const own = placeOf('one');
    await screen.rerender(<Both way={way} shown="two" memory={undefined} />);
    await rest();
    expect(placeOf('two')[0]).toBe('Row 0');
    viewOf('two').scrollTop = 900;
    await rest();
    await screen.rerender(<Both way={way} shown="one" memory={undefined} />);
    await pictures(2);
    expect(placeOf('one')).toEqual(own);
  });
});
