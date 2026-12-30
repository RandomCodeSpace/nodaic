import '../src/styles.css';
import './tall.css';
import { useLayoutEffect, type ReactElement, type ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { afterEach, beforeEach, expect, onTestFinished, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { setLook } from '../../ui/tests/setup.ts';
import { Graph } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { MermaidBlock } from '../src/mermaid/index.ts';

// While a page starts, each question for a size or a style makes the browser do all styles and the layout at once, and then
// again for its picture. With ten graphs in a conversation, these were ten complete layouts. The first message of a
// ResizeObserver comes after the layout of the picture, so it is free.

const nodes = Array.from({ length: 9 }, (_, at) => ({ id: `n${String(at)}`, label: `Step ${String(at)}` }));
const edges = nodes.slice(1).map(({ id }, at) => ({ from: `n${String(at)}`, to: id }));
const chain = layoutGraph(nodes, edges);
const Parts = (): ReactElement => (
  <>
    {[1, 2, 3].map((at) => (
      <Graph key={at} label={`Graph ${String(at)}`} {...chain} embedded={at === 2} />
    ))}
    <MermaidBlock text={'flowchart LR\n a --> b'} defaultView="live" />
    <MermaidBlock text={'flowchart TD\n a --> b'} />
    <MermaidBlock text={'pie\n "a" : 1\n "b" : 2'} title="Parts" />
  </>
);

/** `onReady` runs after the last effect before the picture. */
function Start({ onReady, children }: { onReady: () => void; children: ReactNode }): ReactNode {
  useLayoutEffect(onReady, [onReady]);
  return children;
}

function start(element: ReactElement, onReady: () => void = () => undefined): HTMLElement {
  const place = document.createElement('div');
  document.body.append(place);
  const root = createRoot(place);
  onTestFinished(() => {
    root.unmount();
    place.remove();
  });
  flushSync(() => root.render(<Start onReady={onReady}>{element}</Start>));
  return place;
}

beforeEach(async () => {
  setLook('paper', 'light');
  await page.viewport(700, 800);
});
afterEach(() => vi.restoreAllMocks());

test('the first render of graphs and diagrams asks for no size and no style', () => {
  let hears = true;
  const asked: string[] = [];
  const hear = (name: string): void => {
    if (hears) asked.push(`${name} ${new Error(name).stack ?? ''}`);
  };
  for (const name of ['clientHeight', 'clientWidth', 'scrollHeight', 'scrollWidth'] as const) {
    // oxlint-disable-next-line typescript/unbound-method -- it gets its element below
    const real = Object.getOwnPropertyDescriptor(Element.prototype, name)?.get;
    vi.spyOn(Element.prototype, name, 'get').mockImplementation(function get(this: Element) {
      hear(name);
      return Number(real?.call(this));
    });
  }
  // oxlint-disable-next-line typescript/unbound-method -- it gets its element below
  const { getBoundingClientRect } = Element.prototype;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function ask(this: Element) {
    hear('getBoundingClientRect');
    return getBoundingClientRect.call(this);
  });
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((...given) => {
    hear('getComputedStyle');
    return style(...given);
  });
  start(<Parts />, () => {
    hears = false;
  });
  expect(hears).toBe(false);
  expect(asked).toEqual([]);
});

test('the first picture that a person sees has the view of the live graph, and the page hears no error', async () => {
  const errors: string[] = [];
  const onError = (event: ErrorEvent): void => {
    errors.push(event.message);
  };
  window.addEventListener('error', onError);
  onTestFinished(() => window.removeEventListener('error', onError));
  const place = start(<Parts />);
  const views = (): (string | null)[] =>
    [...place.querySelectorAll('.nd-graph-stage .nd-graph-drawing')].map((one) =>
      one.getAttribute('viewBox'),
    );
  expect(place.querySelector('.nd-graph-stage[data-placed]')).toBeNull();
  // An observer that is newer hears after ours, in the same frame and before the browser paints.
  const first = await new Promise<(string | null)[]>((done) => {
    const sizes = new ResizeObserver(() => {
      sizes.disconnect();
      done(views());
    });
    sizes.observe(place);
  });
  expect(place.querySelectorAll('.nd-graph-stage[data-placed]').length).toBeGreaterThanOrEqual(3);
  await new Promise((done) => {
    setTimeout(done, 100);
  });
  expect(views().slice(0, 3)).toEqual(first.slice(0, 3));
  expect(errors).toEqual([]);
});

test('all questions come before the first change, also when all graphs get a new width', async () => {
  const place = start(<Parts />);
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  const order: string[] = [];
  const style = window.getComputedStyle.bind(window);
  vi.spyOn(window, 'getComputedStyle').mockImplementation((element, ...rest) => {
    if (element.matches('.nd-graph')) order.push('question');
    return style(element, ...rest);
  });
  // oxlint-disable-next-line typescript/unbound-method -- it gets its element below
  const { setAttribute } = Element.prototype;
  vi.spyOn(Element.prototype, 'setAttribute').mockImplementation(function set(this: Element, name, value) {
    if (name === 'viewBox') order.push('change');
    setAttribute.call(this, name, value);
  });
  place.style.inlineSize = '500px';
  await expect.poll(() => order.filter((one) => one === 'change').length).toBeGreaterThanOrEqual(3);
  // A drawing that comes later has its own frame, so only the first ones count.
  expect(order.slice(0, 3)).toEqual(['question', 'question', 'question']);
});
