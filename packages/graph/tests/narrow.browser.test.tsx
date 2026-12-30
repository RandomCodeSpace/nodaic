import '../src/styles.css';
import './tall.css';
import type { ReactElement } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { Mermaid, MermaidBlock, MermaidPicture } from '../src/mermaid/index.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 40_000 });
const slow = { timeout: 25_000 };

/** A little wider than a phone. */
const little = 'flowchart LR\n a[Read] --> b[Check it] --> c[Done]';
const five = 'flowchart LR\n a[Question] --> b[Search] --> c[Read] --> d[Check] --> e[Answer]';
const broad = `flowchart LR
  u([User]) --> p[Planner]
  p --> s[Search tool] & c[Code tool] & d[Data tool]
  s & c & d --> m[(Memory)]
  m --> p
  p --> r([Answer with sources])`;
const groups = `flowchart LR
  subgraph web [Browser]
    ui[Page] --> cache[(Local store)]
  end
  subgraph api [Server]
    direction TB
    gate[Gateway] --> work[Worker] --> db[(Database)]
  end
  ui -->|HTTPS| gate
  work -.->|event| ui`;
const huge = `flowchart LR\n ${Array.from({ length: 16 }, (_, at) => `s${String(at)}[Step number ${String(at)}]`).join(' --> ')}`;

type Way = (text: string) => ReactElement;
const live: Way = (text) => <MermaidBlock text={text} defaultView="live" />;
const picture: Way = (text) => <MermaidBlock text={text} />;
const limited: Record<string, Way> = { 'a live graph': live, 'a picture': picture };
const ways: Record<string, Way> = {
  ...limited,
  Mermaid: (text) => <Mermaid text={text} />,
  'the picture of a server': (text) => <MermaidPicture text={text} />,
};

/** The window is wide. Only the place is narrow. */
beforeEach(async () => {
  await page.viewport(1000, 900);
  setLook('paper', 'light');
});

/** The place has its width before the part comes. */
const inPlace = async (width: number, part: ReactElement) => {
  const container = document.createElement('div');
  container.style.width = `${String(width)}px`;
  document.body.append(container);
  return render(part, { container });
};
const nodesOf = (root: Element): DOMRect[] =>
  [...root.querySelectorAll('.react-flow__node:not(.react-flow__node-panel), .nd-graph-item')]
    .map((node) => (node.matches('.nd-graph-item') ? (node.lastElementChild ?? node) : node))
    .map((node) => node.getBoundingClientRect())
    .filter(({ width }) => width > 0);
/** The way from the first step to the second one. */
const wayOf = (root: Element): string => {
  const [a, b] = nodesOf(root);
  // For one frame, a drawing from a place of a different width is hidden.
  if (!a || !b || root.querySelector('[style*="visibility: hidden"]')) return '';
  return b.top >= a.bottom - 1 ? 'down' : b.left >= a.right - 1 ? 'right' : 'other';
};
/** The names of the steps that are not complete in the place, and the number of the steps. */
const outside = (root: Element): [number, number] => {
  const box = (root.querySelector('.nd-diagram-body') ?? root).getBoundingClientRect();
  const all = nodesOf(root);
  const cut = all.filter(
    ({ left, right, top, bottom }) =>
      left < box.left - 1 || right > box.right + 1 || top < box.top - 1 || bottom > box.bottom + 1,
  );
  return [cut.length, all.length];
};
const settled = (time = 300): Promise<void> =>
  new Promise((done) => {
    setTimeout(done, time);
  });

describe.each(Object.entries(ways))('%s in a narrow place', (kind, way) => {
  test('a flow that is a little too wide becomes smaller', async () => {
    const screen = await inPlace(330, way(little));
    await ready(screen.container);
    await expect.poll(() => outside(screen.container), slow).toEqual([0, 3]);
    await expect.poll(() => wayOf(screen.container), slow).toBe('right');
  });

  test.each([
    ['five steps', five, 5, 356],
    // On a phone, their letters would have less than 10 px, so there they are cut.
    ['many steps beside each other', broad, 7, 480],
    ['groups', groups, 5, 480],
  ])('%s go down, and all of them are there', async (_name, text, count, width) => {
    const screen = await inPlace(width, way(text));
    await ready(screen.container);
    await expect.poll(() => outside(screen.container), slow).toEqual([0, count]);
    // Without a script, a drawing turns only if it then also fits on a phone.
    if (width === 356 || kind !== 'the picture of a server')
      await expect.poll(() => wayOf(screen.container), slow).toBe('down');
    const paper = [...screen.container.querySelectorAll('.nd-graph-paper')].filter(
      (one) => one.clientWidth > 0,
    );
    for (const one of paper) expect(one.scrollWidth).toBeLessThanOrEqual(one.clientWidth + 1);
    await expectNoFaults(screen.container, { 'color-contrast': { enabled: false } });
  });

  test('in a wide place, the flow has the direction of its author', async () => {
    const screen = await inPlace(760, way(five));
    await ready(screen.container);
    await expect.poll(() => outside(screen.container), slow).toEqual([0, 5]);
    await expect.poll(() => wayOf(screen.container), slow).toBe('right');
  });
});

describe.each(Object.entries(limited))('%s', (_, way) => {
  test('a very large flow starts at its first step', async () => {
    const screen = await inPlace(356, way(huge));
    await ready(screen.container);
    await expect.poll(() => wayOf(screen.container), slow).toBe('right');
    const box = screen.container.getBoundingClientRect();
    const [first] = nodesOf(screen.container);
    expect(first?.left).toBeGreaterThanOrEqual(box.left);
    expect(first?.right).toBeLessThan(box.right);
    expect(outside(screen.container)[0]).toBeGreaterThan(0);
  });

  test('shows only one direction while the page loads', async () => {
    const seen = new Set<string>();
    let active = true;
    const look = (): void => {
      seen.add(wayOf(document.body));
      if (active) requestAnimationFrame(look);
    };
    look();
    const screen = await inPlace(356, way(five.replace('Question', 'A new one')));
    await ready(screen.container);
    await settled(600);
    active = false;
    expect([...seen].filter(Boolean)).toEqual(['down']);
  });

  // The first render does not ask for the width, so it takes the one of the last diagram.
  test('a drawing that comes back in a narrower place is never there in the wrong direction', async () => {
    const text = five.replace('Question', 'It comes back');
    const wide = await inPlace(760, way(text));
    await expect.poll(() => wayOf(wide.container), slow).toBe('right');
    const narrow = await inPlace(356, way(text));
    await expect.poll(() => wayOf(narrow.container), slow).toBe('down');
    await narrow.unmount();
    // The drawing is ready in both directions now, and the last width is a large one.
    await wide.unmount();
    const last = await inPlace(760, way(five));
    await expect.poll(() => wayOf(last.container), slow).toBe('right');
    const seen = new Set<string>();
    let active = true;
    // The newest observer comes last before the browser draws the frame, so this is what a person sees.
    const frame = new ResizeObserver(() => {
      const place = document.querySelector('[data-again]');
      if (place) seen.add(wayOf(place));
    });
    const look = (): void => {
      frame.disconnect();
      frame.observe(document.body);
      if (active) requestAnimationFrame(look);
    };
    look();
    const place = document.createElement('div');
    place.dataset.again = '';
    place.style.width = '356px';
    document.body.append(place);
    const again = await render(way(text), { container: place });
    await expect.poll(() => wayOf(again.container), slow).toBe('down');
    await settled();
    active = false;
    frame.disconnect();
    expect([...seen].filter(Boolean)).toEqual(['down']);
  });

  test('turns with the width of the place, and not for some pixels', async () => {
    const screen = await inPlace(760, way(five));
    await ready(screen.container);
    const to = async (width: number): Promise<string> => {
      screen.container.style.width = `${String(width)}px`;
      await settled();
      return wayOf(screen.container);
    };
    await expect.poll(() => wayOf(screen.container), slow).toBe('right');
    expect(await to(420)).toBe('down');
    expect(await to(760)).toBe('right');
    // The first width where it turns, and then a small way back.
    let width = 600;
    while (width > 400 && (await to(width)) === 'right') width -= 10;
    expect(width).toBeGreaterThan(480);
    const seen: string[] = [];
    for (const more of [8, 0, 12, 4, 0]) seen.push(await to(width + more));
    expect(seen).toEqual(['down', 'down', 'down', 'down', 'down']);
  });
});
