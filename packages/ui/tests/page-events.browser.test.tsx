import { expect, onTestFinished, test, vi } from 'vitest';
import { onOwn, onPage, onPageAll, stopForAll, stopForPage } from '../src/components/page-events.ts';

const press = (target: EventTarget = document.body, type = 'mouseup'): boolean =>
  target.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true }));

test('many parts have one listener for each kind, and none after the last one', () => {
  const [add, remove] = [vi.spyOn(window, 'addEventListener'), vi.spyOn(window, 'removeEventListener')];
  onTestFinished(() => void vi.restoreAllMocks());
  const runs = Array.from({ length: 20 }, () => vi.fn());
  const ends = runs.map((run) => onPageAll(['mouseup', 'dragover'], run));
  ends.push(onPage('mouseup', vi.fn(), 'first'));
  expect(add.mock.calls.map(([type]) => type)).toEqual(['mouseup', 'dragover']);
  press();
  for (const run of runs) expect(run).toHaveBeenCalledOnce();
  for (const end of ends) end();
  expect(remove.mock.calls.map(([type]) => type)).toEqual(['dragover', 'mouseup']);
  press();
  expect(runs[0]).toHaveBeenCalledOnce();
});

test('the turns come in their order, around the elements of the page', () => {
  const order: string[] = [];
  const button = document.createElement('button');
  document.body.append(button);
  button.addEventListener('mouseup', () => order.push('page'));
  const ends = (['end', 'start', 'first'] as const).map((turn) =>
    onPage('mouseup', () => order.push(turn), turn),
  );
  onTestFinished(() => {
    for (const end of ends) end();
    button.remove();
  });
  press(button);
  expect(order).toEqual(['first', 'start', 'page', 'end']);
});

test('a part keeps an event from the page, or from all', () => {
  const [first, start, atPage] = [vi.fn(), vi.fn(), vi.fn()];
  document.body.addEventListener('mouseup', atPage);
  let stop = stopForPage;
  const ends = [
    onPage('mouseup', (event) => stop(event), 'first'),
    onPage('mouseup', first, 'first'),
    onPage('mouseup', start),
  ];
  onTestFinished(() => {
    for (const end of ends) end();
    document.body.removeEventListener('mouseup', atPage);
  });
  press();
  expect([first, start, atPage].map(({ mock }) => mock.calls.length)).toEqual([1, 0, 0]);
  stop = stopForAll;
  press();
  expect([first, start, atPage].map(({ mock }) => mock.calls.length)).toEqual([1, 0, 0]);
  stop = () => undefined;
  press();
  expect([first, start, atPage].map(({ mock }) => mock.calls.length)).toEqual([2, 1, 1]);
});

test('a part that goes away or fails takes nothing from the others', () => {
  const failed = vi.fn((event: ErrorEvent) => event.preventDefault());
  window.addEventListener('error', failed);
  const [gone, last] = [vi.fn(), vi.fn()];
  const ends = [
    onPage('mouseup', () => {
      ends[1]?.();
      throw new Error('A fault');
    }),
    onPage('mouseup', gone),
    onPage('mouseup', last),
  ];
  onTestFinished(() => {
    for (const end of ends) end();
    window.removeEventListener('error', failed);
  });
  press();
  expect(gone).not.toHaveBeenCalled();
  expect(last).toHaveBeenCalledOnce();
  expect(failed).toHaveBeenCalledOnce();
});

test('the scroll of a box is only for this box', () => {
  const [outer, inner] = [document.createElement('div'), document.createElement('div')];
  outer.append(inner);
  document.body.append(outer);
  const [one, two] = [vi.fn(), vi.fn()];
  const ends = [onOwn(outer, 'scroll', one), onOwn(inner, 'scroll', two)];
  inner.dispatchEvent(new Event('scroll'));
  expect([one, two].map(({ mock }) => mock.calls.length)).toEqual([0, 1]);
  outer.dispatchEvent(new Event('scroll'));
  expect([one, two].map(({ mock }) => mock.calls.length)).toEqual([1, 1]);
  for (const end of ends) end();
  outer.dispatchEvent(new Event('scroll'));
  expect(one).toHaveBeenCalledOnce();
  outer.remove();
});
