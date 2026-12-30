// What a graph and a diagram cost while a person scrolls a long page, for example a conversation with many of them.
import '../src/styles.css';
import './tall.css';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { GraphPicture } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { MermaidBlock, MermaidPicture } from '../src/mermaid/index.ts';
import { enqueue } from '../src/mermaid/queue.ts';
import type { GraphEdge, GraphItem } from '../src/types.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });
const slow = { timeout: 15_000 };
const high = 'flowchart TD\n a[Question] --> b[Search] --> c[Read] --> d[Check]';
const low = 'flowchart LR\n a --> b';

beforeEach(async () => {
  await page.viewport(1000, 900);
  setLook('paper', 'light');
});

const find = (root: Element, selector: string): HTMLElement => {
  const found = root.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`There is no ${selector}.`);
  return found;
};
/** The parts with a name of a container that they can answer. */
const containersIn = (root: Element): string[] =>
  [...root.querySelectorAll('*')].flatMap((one) => {
    const { containerType } = getComputedStyle(one);
    return containerType === 'normal' ? [] : [`${one.getAttribute('class') ?? ''}: ${containerType}`];
  });

/** The buttons are below the title, or beside it. */
const lines = (box: Element): number => {
  const title = find(box, '.nd-diagram-title').getBoundingClientRect();
  const buttons = find(box, '.nd-diagram-buttons').getBoundingClientRect();
  return buttons.top >= title.bottom - 1 ? 2 : 1;
};

/**
 * Each element with a `container-type` makes the browser do the layout before the style, in each picture while a page
 * scrolls. With some hundred of them in a long conversation, this was the largest part of the time. So a part that asks one
 * question has an attribute from the observer that is there already. Do not bring the container back.
 */
describe('a diagram in a text is no container, because each one costs a pass of the style in each picture', () => {
  test('the live graph, and the head after its first measurement', async () => {
    const screen = await render(<MermaidBlock text={high} defaultView="live" />);
    await ready(screen.container);
    await expect.poll(() => screen.container.querySelector('[data-ready]'), slow).not.toBeNull();
    expect(containersIn(screen.container)).toEqual([]);
    // Without a container, the size still does not depend on the content.
    expect(getComputedStyle(find(screen.container, '.nd-graph')).contain).toMatch(/size/);
    expect(getComputedStyle(find(screen.container, '.nd-diagram-block')).contain).toMatch(/inline-size/);
  });

  test('the head changes at 26rem, before the first picture and after a change of the width', async () => {
    // The block has a border of 1 px, and the limit is for the room in it.
    for (const [width, count] of [
      [417, 2],
      [418, 1],
    ] as const) {
      const box = document.createElement('div');
      document.body.append(box);
      box.style.inlineSize = `${String(width)}px`;
      const screen = await render(<MermaidBlock title="The way in" text={high} />, { container: box });
      // The last block had a different width. No question to the browser is necessary: until it tells the width, the block is
      // a container.
      expect([width, lines(box)]).toEqual([width, count]);
      await new Promise(requestAnimationFrame);
      expect([width, lines(box)]).toEqual([width, count]);
      box.style.inlineSize = `${String(width === 417 ? 700 : 300)}px`;
      await expect.poll(() => lines(box), slow).toBe(3 - count);
      await screen.unmount();
      box.remove();
    }
  });

  test('HTML from a server asks its container until a script runs, so it is right on a phone', () => {
    const box = document.createElement('div');
    box.append(
      ...new DOMParser().parseFromString(
        renderToString(<MermaidBlock title="The way in" text={high} />),
        'text/html',
      ).body.children,
    );
    document.body.append(box);
    for (const [width, top] of [
      [900, false],
      [340, true],
    ] as const) {
      box.style.inlineSize = `${String(width)}px`;
      const title = find(box, '.nd-diagram-title').getBoundingClientRect();
      const buttons = find(box, '.nd-diagram-buttons').getBoundingClientRect();
      expect(buttons.top >= title.bottom - 1).toBe(top);
      expect(
        Math.abs(find(box, '.nd-diagram-head').getBoundingClientRect().right - buttons.right),
      ).toBeLessThan(8);
    }
    box.remove();
  });

  test('the head does not change after its first drawing: each change is one more pass of the style', async () => {
    // The first block of a page measures. The next ones have mostly the same width.
    const first = await render(<MermaidBlock text={high} />);
    await ready(first.container);
    await expect.poll(() => first.container.querySelector('[data-room="wide"]'), slow).not.toBeNull();
    const changes: string[] = [];
    const watch = new MutationObserver((records) => {
      // React takes the name of an input away and writes it again, so only the first value and the last one count.
      const seen = new Map<Node, Set<string>>();
      for (const { attributeName, oldValue, target } of records) {
        const names = seen.get(target) ?? new Set();
        const name = attributeName ?? '';
        if (!(target instanceof Element) || target.closest('.nd-diagram-body') || names.has(name)) continue;
        seen.set(target, names.add(name));
        if (target.getAttribute(name) !== oldValue)
          changes.push(`${target.getAttribute('class') ?? target.tagName} ${name}`);
      }
    });
    const box = document.createElement('div');
    document.body.append(box);
    const screen = await render(<MermaidBlock text={high.replace('Read', 'Look')} />, { container: box });
    // The first frame says the width of the block. React itself sets some attributes of an input while it puts it into the page.
    await expect.poll(() => box.querySelector('[data-room="wide"]')).not.toBeNull();
    watch.observe(box, { attributes: true, attributeOldValue: true, subtree: true });
    await ready(box);
    await new Promise((done) => {
      setTimeout(done, 100);
    });
    watch.disconnect();
    expect(box.querySelector('[data-room="wide"]')).not.toBeNull();
    // The figure says when it is busy. A screen reader needs that.
    expect(changes.filter((name) => !name.endsWith('aria-busy'))).toEqual([]);
    await screen.unmount();
    box.remove();
  });

  test('a press on the button for the large view waits for the drawing', async () => {
    // The diagrams of a page draw one after the other. This one holds the next one back until the test opens it.
    const gate: { open?: () => void } = {};
    enqueue(
      () =>
        new Promise<void>((done) => {
          gate.open = done;
        }),
    );
    const screen = await render(<MermaidBlock text={high.replace('Read', 'Wait')} />);
    const button = screen.getByRole('button', { name: 'Large view' });
    await expect.element(button).toBeEnabled();
    await button.click();
    expect(screen.container.querySelector('.nd-graph-drawing')).toBeNull();
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    gate.open?.();
    await expect.element(screen.getByRole('dialog', { name: 'Flowchart' })).toBeVisible();
    await userEvent.keyboard('{Escape}');
    // A text with a mistake has no large view.
    await screen.rerender(<MermaidBlock text={'flowchart LR\n a --> ['} />);
    await expect.element(button).toBeDisabled();
    // A press before the mistake is known does not open the view after the next correct text.
    await screen.rerender(<MermaidBlock text={high.replace('Read', 'Late')} />);
    await expect.element(button).toBeEnabled();
    await button.click();
    await screen.rerender(<MermaidBlock text={'flowchart LR\n b --> ['} />);
    await expect.element(button).toBeDisabled();
    await screen.rerender(<MermaidBlock text={high.replace('Read', 'Later')} />);
    await ready(screen.container);
    await expect.element(button).toBeEnabled();
    expect(document.querySelector('dialog[open], [role="dialog"]')).toBeNull();
  });

  test('the buttons of a live graph come with the pointer, but not in a low place', async () => {
    for (const [text, opacity] of [
      [high, '1'],
      [low, '0'],
    ] as const) {
      const screen = await render(<MermaidBlock text={text} defaultView="live" />);
      await ready(screen.container);
      await expect.poll(() => screen.container.querySelector('[data-ready]'), slow).not.toBeNull();
      if (matchMedia('(hover: hover)').matches) {
        await userEvent.hover(find(screen.container, '.nd-graph'), { position: { x: 20, y: 20 } });
        await new Promise((done) => {
          setTimeout(done, 400);
        });
        expect(getComputedStyle(find(screen.container, '.nd-graph-controls')).opacity).toBe(opacity);
      }
      expect(find(screen.container, '.nd-graph-live').hasAttribute('data-low')).toBe(opacity === '0');
      await screen.unmount();
    }
  });
});

const chain = (count: number): ReactElement => {
  const nodes = Array.from({ length: count }, (_, at) => ({
    id: `n${String(at)}`,
    label: `Step ${String(at)}`,
  }));
  const edges = nodes.slice(1).map(({ id }, at) => ({ from: `n${String(at)}`, to: id }));
  return (
    <GraphPicture label={`${String(count)} steps`} {...layoutGraph<GraphItem, GraphEdge>(nodes, edges)} />
  );
};
const animationsOf = (root: Element): number[] =>
  [...root.querySelectorAll('.nd-graph-paper')]
    .filter(({ clientWidth }) => clientWidth > 0)
    .map((paper) => paper.getAnimations().length);

/**
 * The soft edge needs three animations on the scroll position of its box. The browser counts them in each picture, also if
 * the box has nothing to scroll and they do nothing. So a picture that fits has none.
 */
describe.runIf(CSS.supports('animation-timeline: scroll()'))(
  'a picture that is complete has no animation for its soft edge, because each one costs time while the page scrolls',
  () => {
    test('a picture of a graph, of a flowchart, of a different diagram, and in a block', async () => {
      const screen = await render(
        <>
          {chain(2)}
          <MermaidPicture text={low} />
          <MermaidPicture text={'pie\n "a" : 1\n "b" : 2'} />
          <MermaidBlock text={high} />
        </>,
      );
      await ready(screen.container);
      await expect.poll(() => animationsOf(screen.container), slow).toEqual([0, 0, 0, 0]);
    });

    test('it comes back when the place is too narrow, with its soft edge', async () => {
      const box = document.createElement('div');
      document.body.append(box);
      const screen = await render(chain(6), { container: box });
      const masks = (): string => getComputedStyle(find(box, '.nd-graph-paper')).maskImage;
      await expect.poll(() => animationsOf(box), slow).toEqual([0]);
      expect(masks()).toBe('none');
      box.style.inlineSize = '300px';
      await expect.poll(() => animationsOf(box), slow).toEqual([3]);
      await expect.poll(masks, slow).toMatch(/gradient/);
      box.style.inlineSize = '';
      await expect.poll(() => animationsOf(box), slow).toEqual([0]);
      await screen.unmount();
      box.remove();
    });

    test('HTML without a script always has them, because nobody measures it there', () => {
      const box = document.createElement('div');
      box.append(...new DOMParser().parseFromString(renderToString(chain(6)), 'text/html').body.children);
      box.style.inlineSize = '300px';
      document.body.append(box);
      expect(animationsOf(box)).toEqual([3]);
      box.remove();
    });
  },
);
