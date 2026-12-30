// What a graph and a diagram cost while a person scrolls a long page, for example a conversation with many of them.
import '../src/styles.css';
import './tall.css';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { setLook } from '../../ui/tests/setup.ts';
import { MermaidBlock } from '../src/mermaid/index.ts';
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
