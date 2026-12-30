// What stands above what in a graph. Each layer costs time in each picture of a scroll, so a graph to read has only the ones
// that it needs.
import '../src/styles.css';
import type { ReactElement } from 'react';
import { beforeEach, expect, test } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { Graph } from '../src/index.ts';

const nodes = [
  { id: 'a', label: 'Read', position: { x: 0, y: 40 } },
  { id: 'b', label: 'Change', detail: 'Two files', tone: 'success', position: { x: 180, y: 0 } },
] as const;
const edges = [{ from: 'a', to: 'b' }] as const;
const nothing = (): void => undefined;
const all = (selector: string): HTMLElement[] => [...document.querySelectorAll<HTMLElement>(selector)];
const values = (selector: string, name: 'position' | 'zIndex' | 'textShadow'): string[] => [
  ...new Set(all(selector).map((element) => getComputedStyle(element)[name])),
];

function Small(props: { embedded?: boolean; onConnect?: () => void }): ReactElement {
  return (
    <div ref={(element) => element?.style.setProperty('height', '300px')}>
      <Graph label="Work" nodes={nodes} edges={edges} {...props} />
    </div>
  );
}
const live = (): Promise<void> =>
  expect
    .poll(() => all('.nd-graph-live[data-ready] .nd-graph-port').length, { timeout: 15_000 })
    .toBeGreaterThan(3);

beforeEach(async () => {
  await page.viewport(900, 700);
  setLook('paper', 'light');
});

test('a port stands above its node only if a person can connect it', async () => {
  const screen = await render(<Small />);
  await live();
  expect(values('.nd-graph-port', 'zIndex')).toEqual(['auto']);
  await screen.rerender(<Small onConnect={nothing} />);
  await expect.poll(() => values('.nd-graph-port', 'zIndex')).toEqual(['1']);
});

test('the box of a node is a layer only above a card, and there the words are above it', async () => {
  const screen = await render(<Small />);
  await live();
  expect(all('.nd-graph-card-box')).toHaveLength(0);
  expect(values('.nd-graph-live .nd-graph-box', 'position')).toEqual(['static']);
  await screen.unmount();
  await render(<Small embedded />);
  await live();
  const cards = all('.nd-graph-card-box').length;
  expect(cards).toBeGreaterThan(0);
  const boxes = all('.nd-graph-live .nd-graph-card-box + .nd-graph-box');
  expect(boxes.map((box) => getComputedStyle(box).position)).toEqual(Array(cards).fill('relative'));
});

test('the words have a halo only in a look that puts them on the canvas', async () => {
  await render(<Small />);
  await expect.poll(() => all('.nd-graph-node').length).toBeGreaterThan(1);
  // A shadow with a transparent color costs as much as one that a person sees.
  expect(values('.nd-graph-node', 'textShadow')).toEqual(['none']);
  setLook('transit', 'light');
  const [halo = ''] = values('.nd-graph-node', 'textShadow');
  expect(halo.match(/rgb\(/g)).toHaveLength(4);
});

test('a graph in a text has no layer of its own, and still nothing of it stands over a part of the page', async () => {
  await render(
    <>
      <div
        className="bar"
        ref={(element) =>
          element?.setAttribute(
            'style',
            'position: sticky; top: 0; z-index: 1; height: 500px; margin-bottom: -500px',
          )
        }
      />
      <Small embedded />
    </>,
  );
  await live();
  const [graph] = all('.nd-graph');
  if (!graph) throw new Error('No graph');
  expect(getComputedStyle(graph).isolation).toBe('auto');
  graph.querySelector<HTMLElement>('.react-flow__node')?.focus();
  const controls = all('.nd-graph-controls')[0];
  if (!controls) throw new Error('No buttons');
  await expect.poll(() => getComputedStyle(controls).opacity).toBe('1');
  const at = (): string | undefined => {
    const { left, top, width, height } = controls.getBoundingClientRect();
    return document.elementFromPoint(left + width / 2, top + height / 2)?.closest('.bar, .nd-graph-controls')
      ?.className;
  };
  expect(at()).toBe('bar');
  // Without the bar, the buttons are above the graph.
  all('.bar')[0]?.style.setProperty('display', 'none');
  window.scrollTo(0, 0);
  expect(at()).toContain('nd-graph-controls');
});

test('a graph on a page has a layer, because its points stand below it', async () => {
  await render(<Small />);
  await live();
  expect(values('.nd-graph', 'position')).toEqual(['relative']);
  expect(getComputedStyle(all('.nd-graph')[0] ?? document.body).isolation).toBe('isolate');
  expect(values('.nd-graph-dots', 'zIndex')).toEqual(['-1']);
});
