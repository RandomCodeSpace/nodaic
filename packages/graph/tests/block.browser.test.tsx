import '../src/styles.css';
import './tall.css';
import { useState } from 'react';
import { beforeEach, describe, expect, test, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { cutEdges } from '../../ui/tests/cut-edges.ts';
import { ViewerPlace } from '@nodaic/ui';
import { MermaidBlock, type MermaidView } from '../src/mermaid/index.ts';
import { samples } from './mermaid-samples.ts';
import { ready } from './parts.tsx';

vi.setConfig({ testTimeout: 30_000 });
const slow = { timeout: 15_000 };

const login = `flowchart TD
  A[Open the app] --> B{Logged in?}
  B -->|Yes| C[Dashboard]
  B -->|No| D[Login page]
  D --> E{Valid?}
  E -->|Yes| C
  E -->|No| F[Error]
  F --> D
  C --> G([Done])`;
/** Longer than its place in a text. */
const long = `${login}\n  G --> H[Send a mail] --> I[Archive]`;
const chain = `flowchart LR\n ${Array.from({ length: 9 }, (_, at) => `s${String(at)}`).join(' --> ')}`;

beforeEach(async () => {
  await page.viewport(1000, 900);
  setLook('paper', 'light');
});

const find = (root: Element, selector: string): HTMLElement => {
  const found = root.querySelector<HTMLElement>(selector);
  if (!found) throw new Error(`There is no ${selector}.`);
  return found;
};
const nodeOf = (root: Element, name: string): HTMLElement => {
  const node = [...root.querySelectorAll<HTMLElement>('.react-flow__node')].find(
    ({ textContent }) => textContent.trim() === name,
  );
  if (!node) throw new Error(`There is no node ${name}.`);
  return node;
};
const zoomOf = (root: Element): number =>
  Number(/scale\(([\d.]+)\)/.exec(find(root, '.react-flow__viewport').style.transform)?.[1]);

/** The application keeps the view. */
function Own() {
  const [view, setView] = useState<MermaidView>('source');
  return <MermaidBlock text={login} view={view} onViewChange={setView} />;
}

describe('the head', () => {
  test('has the kind or the title, the things of the application, and a button that copies the text', async () => {
    const screen = await render(
      <>
        <MermaidBlock text={login} aside={<button type="button">Own</button>} />
        <MermaidBlock text={samples['pie'] ?? ''} />
        <MermaidBlock text={login} title="The way in" views={['picture']} />
      </>,
    );
    await ready(screen.container);
    const titles = [...screen.container.querySelectorAll('.nd-diagram-title')];
    expect(titles.map(({ textContent }) => textContent)).toEqual(['Flowchart', 'Runs', 'The way in']);
    await expect.element(screen.getByRole('button', { name: 'Own' })).toBeVisible();
    // Only a flowchart can be live, and one view needs no switch.
    const switches = [...screen.container.querySelectorAll('figure')].map((figure) =>
      [...figure.querySelectorAll('.nd-segment')].map(({ textContent }) => textContent),
    );
    expect(switches).toEqual([['Live', 'Picture', 'Text'], ['Picture', 'Text'], []]);
    await expect.element(screen.getByRole('img', { name: 'Flowchart, 7 steps' }).first()).toBeVisible();
    await expect.element(screen.getByRole('img', { name: 'Pie chart: Runs' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Copy the text of the diagram' }).elements()).toHaveLength(3);
  });

  test('the switch shows the live graph, the picture and the text', async () => {
    const change = vi.fn<(view: MermaidView) => void>();
    const screen = await render(<MermaidBlock text={login} onViewChange={change} />);
    await ready(screen.container);
    await screen.getByRole('radio', { name: 'Text' }).click();
    expect(find(screen.container, 'code').textContent).toBe(login);
    await screen.getByRole('radio', { name: 'Live' }).click();
    await expect.poll(() => screen.container.querySelectorAll('.react-flow__node').length, slow).toBe(7);
    await screen.getByRole('radio', { name: 'Picture' }).click();
    expect(find(screen.container, '.nd-diagram-press .nd-graph-drawing')).toBeTruthy();
    expect(change.mock.calls.map(([view]) => view)).toEqual(['source', 'live', 'picture']);
  });

  test('the application can keep the view', async () => {
    const screen = await render(<Own />);
    await expect.element(screen.getByRole('radio', { name: 'Text' })).toBeChecked();
    await screen.getByRole('radio', { name: 'Picture' }).click();
    await expect.element(screen.getByRole('img', { name: 'Flowchart, 7 steps' })).toBeVisible();
  });

  test('a flowchart with more than 60 steps is a picture', async () => {
    const large = `flowchart TD\n${Array.from({ length: 61 }, (_, at) => `n${String(at >> 1)} --> n${String(at + 1)}`).join('\n')}`;
    const screen = await render(<MermaidBlock text={large} defaultView="live" />);
    await expect.element(screen.getByRole('img', { name: 'Flowchart, 62 steps' }), slow).toBeVisible();
    expect(screen.container.querySelector('.nd-graph')).toBeNull();
    await expect.element(screen.getByRole('radio', { name: 'Live' })).not.toBeInTheDocument();
  });

  test('a wrong text says why, and a text that grows shows as text', async () => {
    const screen = await render(<MermaidBlock text={'flowchart LR\n a --> ['} defaultView="live" />);
    await expect.element(screen.getByText(/could not be drawn: .*line 2/)).toBeVisible();
    expect(screen.container.querySelector('.nd-segmented')).toBeNull();
    await screen.rerender(<MermaidBlock growing text={'flowchart LR\n a --> '} />);
    expect(find(screen.container, 'code').textContent).toContain('a -->');
    expect(screen.container.querySelector('.nd-mermaid-fault')).toBeNull();
  });
});

describe('the picture', () => {
  test('is never wider than its place and not high, and all of its text is large enough to read', async () => {
    await page.viewport(1000, 4000);
    const texts = [
      login,
      chain,
      samples['timeline'] ?? '',
      samples['requirement'] ?? '',
      samples['gantt'] ?? '',
    ];
    const screen = await render(
      <div className="chart-box">
        {texts.map((text) => (
          <MermaidBlock key={text} text={text} />
        ))}
      </div>,
    );
    await ready(screen.container);
    for (const body of screen.container.querySelectorAll('.nd-diagram-body')) {
      const drawing = find(body, '.nd-graph-drawing, .nd-mermaid-drawing').getBoundingClientRect();
      expect(drawing.width).toBeLessThanOrEqual(body.getBoundingClientRect().width + 1);
      expect(drawing.height).toBeLessThanOrEqual(body.querySelector('.nd-graph-drawing') ? 561 : 481);
      // The smallest zoom gives a flowchart letters of 10 px, and the large view has the rest. All else shows complete.
      const svg = find(body, 'svg[viewBox]');
      const [, , inside = 0] = (svg.getAttribute('viewBox') ?? '').split(' ').map(Number);
      if (svg.matches('.nd-graph-drawing'))
        expect(svg.getBoundingClientRect().width / inside).toBeGreaterThan(0.76);
      else expect(svg.dataset['cut']).toBeUndefined();
      expect(find(body, '.nd-graph-paper').scrollWidth).toBeLessThanOrEqual(body.clientWidth + 1);
    }
  });

  test('a press opens the large view, with zoom, and Escape gives the focus back', async () => {
    const screen = await render(<MermaidBlock text={login} />);
    await ready(screen.container);
    await userEvent.click(find(screen.container, '.nd-diagram-press'));
    const dialog = screen.getByRole('dialog', { name: 'Flowchart' });
    await expect.element(dialog).toBeVisible();
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();

    const button = screen.getByRole('button', { name: 'Large view' });
    await button.click();
    await expect.element(dialog).toBeVisible();
    const box = (): HTMLElement => find(document.body, '.nd-zoom-box');
    const percent = (): number =>
      Number.parseInt(find(document.body, '.nd-zoom-view .nd-graph-percent').textContent, 10);
    const first = percent();
    expect(first).toBeGreaterThan(20);
    box().focus();
    await userEvent.keyboard('+');
    expect(percent()).toBeGreaterThan(first);
    const paper = find(document.body, '.nd-zoom-paper');
    const before = paper.getBoundingClientRect().x;
    await userEvent.keyboard('{ArrowRight}');
    expect(paper.getBoundingClientRect().x).toBeLessThan(before - 40);
    await userEvent.keyboard('0');
    expect(percent()).toBe(first);
    const { left, top } = box().getBoundingClientRect();
    box().dispatchEvent(
      new WheelEvent('wheel', {
        ctrlKey: true,
        deltaY: -200,
        clientX: left + 100,
        clientY: top + 100,
        cancelable: true,
      }),
    );
    expect(percent()).toBeGreaterThan(first);
    await expectNoFaults(find(document.body, '[role="dialog"]'));
    await userEvent.keyboard('{Escape}');
    await expect.element(dialog).not.toBeInTheDocument();
    await expect.poll(() => document.activeElement === button.element(), slow).toBe(true);
  });

  // A drawing that is gone looks like a fault, and only "Fit" brings it back.
  test.each([
    ['a small drawing', 'flowchart LR\n a --> b'],
    ['a flowchart', login],
    ['a wide drawing', chain],
    ['a drawing that is no flowchart', samples['timeline'] ?? ''],
  ])('%s never leaves the large view', async (_, text) => {
    const screen = await render(<MermaidBlock text={text} defaultView="live" />);
    await ready(screen.container);
    await screen.getByRole('button', { name: 'Large view' }).click();
    await expect.poll(() => document.querySelector('.nd-zoom-box'), slow).not.toBeNull();
    const box = find(document.body, '.nd-zoom-box');
    const paper = find(document.body, '.nd-zoom-paper');
    // The dialog can still grow.
    await new Promise((done) => {
      setTimeout(done, 400);
    });
    const { left, top, width, height } = box.getBoundingClientRect();
    /** The part of the drawing, or of the window if this one is smaller, that a person sees. */
    const part = (): number => {
      const one = paper.getBoundingClientRect();
      const across = Math.min(one.right, left + width) - Math.max(one.left, left);
      const down = Math.min(one.bottom, top + height) - Math.max(one.top, top);
      if (across <= 0 || down <= 0) return 0;
      return (across * down) / (Math.min(one.width, width) * Math.min(one.height, height));
    };
    const at = (): string => paper.style.transform;
    const wheel = (init: WheelEventInit): void => {
      box.dispatchEvent(
        new WheelEvent('wheel', { clientX: left + 90, clientY: top + 90, cancelable: true, ...init }),
      );
    };
    const first = at();
    wheel({ deltaY: 300 });
    wheel({ deltaX: -300 });
    expect(at()).toBe(first);

    box.setPointerCapture = () => undefined;
    const point = (type: string, pointerId: number, x: number, y: number): void => {
      box.dispatchEvent(
        new PointerEvent(type, { pointerId, button: 0, clientX: left + 200 + x, clientY: top + 200 + y }),
      );
    };
    const far = 5000;
    for (const [x, y] of [
      [far, far],
      [-far, far],
      [far, -far],
      [-far, -far],
    ] as const) {
      point('pointerdown', 1, 0, 0);
      point('pointermove', 1, x, y);
      point('pointerup', 1, x, y);
      expect(part()).toBeGreaterThan(0.249);
      point('pointerdown', 1, 0, 0);
      point('pointerdown', 2, 100, 0);
      point('pointermove', 1, x, y);
      point('pointermove', 2, x + 100, y);
      point('pointerup', 1, x, y);
      point('pointerup', 2, x + 100, y);
      expect(part()).toBeGreaterThan(0.249);
      wheel({ deltaX: x, deltaY: y });
      expect(part()).toBeGreaterThan(0.249);
      wheel({ deltaY: y / 20, ctrlKey: true });
      wheel({ deltaX: -x, deltaY: y });
      expect(part()).toBeGreaterThan(0.249);
    }
    box.focus();
    await userEvent.keyboard('{ArrowRight>40/}{ArrowDown>40/}');
    expect(part()).toBeGreaterThan(0.249);
    await userEvent.keyboard('0');
    expect(at()).toBe(first);
  });

  test('two fingers make the large view larger', async () => {
    const screen = await render(<MermaidBlock text={login} />);
    await ready(screen.container);
    await screen.getByRole('button', { name: 'Large view' }).click();
    await expect.poll(() => document.querySelector('.nd-zoom-box'), slow).not.toBeNull();
    const box = find(document.body, '.nd-zoom-box');
    box.setPointerCapture = () => undefined;
    const { left, top } = box.getBoundingClientRect();
    const finger = (type: string, id: number, x: number): void => {
      box.dispatchEvent(
        new PointerEvent(type, {
          pointerId: id,
          button: 0,
          pointerType: 'touch',
          clientX: left + x,
          clientY: top + 200,
        }),
      );
    };
    const percent = (): number =>
      Number.parseInt(find(document.body, '.nd-zoom-view .nd-graph-percent').textContent, 10);
    const first = percent();
    finger('pointerdown', 1, 200);
    finger('pointerdown', 2, 300);
    finger('pointermove', 2, 400);
    expect(percent()).toBeGreaterThan(first * 1.7);
    finger('pointerup', 1, 200);
    finger('pointerup', 2, 400);
  });
});

describe('the live flowchart', () => {
  test('has the height of its content, and is never larger than normal', async () => {
    const screen = await render(
      <>
        <MermaidBlock text={'flowchart LR\n a --> b'} defaultView="live" />
        <MermaidBlock text={long} defaultView="live" />
      </>,
    );
    await ready(screen.container);
    const [small, large] = [...screen.container.querySelectorAll('.nd-graph')];
    if (!small || !large) throw new Error('A graph is missing.');
    expect(small.getBoundingClientRect().height).toBeLessThan(110);
    expect(zoomOf(small)).toBe(1);
    expect(large.getBoundingClientRect().height).toBe(320);
    // It is cut, so its letters are larger than the smallest ones of 10 px.
    expect(zoomOf(large)).toBeCloseTo(10 / 13 / 0.85);
    // It starts at its first step, and shows that it goes on.
    const [frame, first] = [large, nodeOf(large, 'Open the app')].map((part) => part.getBoundingClientRect());
    if (!frame || !first) throw new Error('There is no first step.');
    expect(first.top).toBeGreaterThanOrEqual(frame.top);
    expect(first.left).toBeGreaterThanOrEqual(frame.left);
    expect(find(large, '.nd-graph-live').dataset['cut']).toBe('bottom');
    expect(small.querySelector('[data-cut]')).toBeNull();
  });

  test('the live graph and the picture are the same place and the same drawing', async () => {
    for (const text of [login, chain, 'flowchart LR\n a --> b']) {
      const screen = await render(<MermaidBlock text={text} defaultView="live" />);
      await ready(screen.container);
      const heightOf = (): number =>
        find(screen.container, '.nd-diagram-body').getBoundingClientRect().height;
      const live = heightOf();
      const name = /\[(.+?)\]/.exec(text)?.[1] ?? 'a';
      const before = nodeOf(screen.container, text === chain ? 's0' : name).getBoundingClientRect();
      await screen.getByRole('radio', { name: 'Picture' }).click();
      await expect.poll(() => screen.container.querySelector('.nd-graph-drawing'), slow).not.toBeNull();
      expect(Math.abs(heightOf() - live)).toBeLessThanOrEqual(1);
      const after = find(screen.container, '.nd-graph-item').getBoundingClientRect();
      // The width of the page and the one of the drawing are not the same to the pixel.
      expect(Math.abs(after.top - before.top)).toBeLessThan(3);
      expect(Math.abs(after.left - before.left)).toBeLessThan(12);
      await screen.unmount();
    }
  });

  test('shows only what helps to read', async () => {
    const screen = await render(<MermaidBlock text={login} defaultView="live" />);
    await ready(screen.container);
    const isShown = (selector: string): boolean =>
      [...screen.container.querySelectorAll(selector)].some((part) => {
        const { width, height } = part.getBoundingClientRect();
        return width * height > 0 && getComputedStyle(part).opacity !== '0';
      });
    expect(isShown('.nd-graph-dots')).toBe(false);
    expect(isShown('.nd-graph-mark:not([data-icon])')).toBe(false);
    for (const port of screen.container.querySelectorAll('.nd-graph-port'))
      expect(getComputedStyle(port, '::before').content).toBe('none');
    // The project of the library asks for its link.
    await expect.element(screen.getByRole('link', { name: 'React Flow attribution' })).toBeVisible();
    // The buttons come with the pointer or with the focus.
    expect(isShown('.nd-graph-controls')).toBe(false);
    // Firefox can say that the mouse left, while it stands still.
    let at = 20;
    await expect
      .poll(async () => {
        at += 1;
        await userEvent.hover(find(screen.container, '.nd-graph'), { position: { x: at, y: at } });
        return isShown('.nd-graph-controls');
      }, slow)
      .toBe(true);
    await userEvent.unhover(find(screen.container, '.nd-graph'));
    await expect.poll(() => isShown('.nd-graph-controls'), slow).toBe(false);
    nodeOf(screen.container, 'Open the app').focus();
    await expect.poll(() => isShown('.nd-graph-controls'), slow).toBe(true);
  });

  test('a form of a step is a pill or a sign, and a color of the author is the ground of its card', async () => {
    const screen = await render(
      <MermaidBlock
        text={'flowchart LR\n a([Start]) --> b{Sure?} --> c[Go]\n style c fill:#dc2626'}
        defaultView="live"
      />,
    );
    await ready(screen.container);
    const card = (name: string): CSSStyleDeclaration =>
      getComputedStyle(find(nodeOf(screen.container, name), '.nd-graph-card'));
    expect(Number.parseFloat(card('Start').borderRadius)).toBeGreaterThan(100);
    expect(Number.parseFloat(card('Sure?').borderRadius)).toBeLessThan(30);
    expect(card('Go').backgroundColor).not.toBe(card('Sure?').backgroundColor);
    expect(nodeOf(screen.container, 'Sure?').querySelector('.nd-graph-mark .nd-icon')).not.toBeNull();
  });

  test('has the direction of its place, and keeps the view of the person', async () => {
    const screen = await render(
      <div className="chart-box">
        <MermaidBlock text={chain} defaultView="live" />
      </div>,
    );
    await ready(screen.container);
    const isDown = (): boolean => {
      const [a, b] = ['s0', 's1'].map((name) => nodeOf(screen.container, name).getBoundingClientRect());
      return (b?.y ?? 0) > (a?.y ?? 0) + 20;
    };
    // The first frame can have the width of the last diagram.
    await expect.poll(isDown, slow).toBe(true);
    screen.container.firstElementChild?.classList.remove('chart-box');
    await expect.poll(isDown, slow).toBe(false);
    expect(zoomOf(screen.container)).toBeGreaterThan(0.75);
    nodeOf(screen.container, 's0').focus();
    // Each corner of this low place has a step, so the buttons come only after a change of the view.
    const bar = find(screen.container, '.nd-graph-controls');
    await expect.poll(() => getComputedStyle(bar).opacity, slow).toBe('0');
    await userEvent.keyboard('-');
    await expect.poll(() => getComputedStyle(bar).opacity, slow).toBe('1');
    await new Promise((done) => {
      setTimeout(done, 400);
    });
    const own = zoomOf(screen.container);
    screen.container.firstElementChild?.classList.add('chart-box');
    await new Promise((done) => {
      setTimeout(done, 400);
    });
    expect(zoomOf(screen.container)).toBeCloseTo(own);
    expect(isDown()).toBe(false);
  });

  test('a selected node keeps its connections strong, and Escape ends it', async () => {
    const screen = await render(<MermaidBlock text={login} defaultView="live" />);
    await ready(screen.container);
    const far = (): string[] =>
      [...screen.container.querySelectorAll('.react-flow__node.nd-graph-far')].map(({ textContent }) =>
        textContent.trim(),
      );
    await userEvent.click(nodeOf(screen.container, 'Valid?'));
    await expect.poll(() => far().toSorted(), slow).toEqual(['Done', 'Logged in?', 'Open the app']);
    expect(screen.container.querySelectorAll('.nd-graph-edge[data-far]')).toHaveLength(5);
    await expectNoFaults(screen.container, { 'color-contrast': { enabled: false } });
    await userEvent.keyboard('{Escape}');
    await expect.poll(far, slow).toEqual([]);
  });

  test('"Reset layout" comes after a move, and puts all back', async () => {
    const screen = await render(<MermaidBlock text={login} defaultView="live" />);
    await ready(screen.container);
    const reset = screen.getByRole('button', { name: 'Reset layout' });
    await expect.element(reset).not.toBeInTheDocument();
    const before = nodeOf(screen.container, 'Login page').style.transform;
    nodeOf(screen.container, 'Open the app').focus();
    await userEvent.click(nodeOf(screen.container, 'Login page'));
    await userEvent.keyboard('{Shift>}{ArrowRight}{ArrowRight}{/Shift}');
    await expect.element(reset).toBeVisible();
    expect(nodeOf(screen.container, 'Login page').style.transform).not.toBe(before);
    await reset.click();
    await expect.element(reset).not.toBeInTheDocument();
    expect(nodeOf(screen.container, 'Login page').style.transform).toBe(before);
  });

  test('the wheel, the Space key and one finger belong to the page', async () => {
    const screen = await render(<MermaidBlock text={login} defaultView="live" />);
    await ready(screen.container);
    const pane = find(screen.container, '.react-flow__pane');
    const wheel = (init: WheelEventInit): WheelEvent => {
      const { left, top } = pane.getBoundingClientRect();
      const event = new WheelEvent('wheel', {
        bubbles: true,
        cancelable: true,
        clientX: left + 50,
        clientY: top + 50,
        ...init,
      });
      pane.dispatchEvent(event);
      return event;
    };
    const first = zoomOf(screen.container);
    expect(wheel({ deltaY: 100 }).defaultPrevented).toBe(false);
    expect(zoomOf(screen.container)).toBe(first);
    expect(wheel({ deltaY: -100, ctrlKey: true }).defaultPrevented).toBe(true);
    await expect.poll(() => zoomOf(screen.container), slow).toBeGreaterThan(first);
    for (let at = 0; at < 30; at++) wheel({ deltaY: -200, ctrlKey: true });
    await expect.poll(() => zoomOf(screen.container), slow).toBe(2);
    for (let at = 0; at < 60; at++) wheel({ deltaY: 200, ctrlKey: true });
    await expect.poll(() => zoomOf(screen.container), slow).toBeCloseTo(0.1);
    await screen.getByRole('button', { name: 'Fit' }).click();
    // Very small nodes are only on a canvas.
    await expect.poll(() => screen.container.textContent.split('Dashboard').length, slow).toBeGreaterThan(1);
    // All of it, also if the letters are small then.
    await expect.poll(() => zoomOf(screen.container), slow).toBeLessThan(first);
    await expect.poll(() => screen.container.querySelectorAll('.react-flow__node').length, slow).toBe(7);

    const node = nodeOf(screen.container, 'Dashboard');
    node.focus();
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    node.dispatchEvent(space);
    expect(space.defaultPrevented).toBe(false);
    expect(screen.container.querySelector('.react-flow__node.selected')).toBeNull();
    for (const part of [pane, node]) expect(getComputedStyle(part).touchAction).toBe('pan-x pan-y');
  });
});

describe.each([
  ['paper', 'light', 1000],
  ['paper', 'dark', 390],
  ['transit', 'light', 390],
  ['transit', 'dark', 1000],
] as const)('%s %s at %i px', (look, scheme, width) => {
  test('has no accessibility fault, and stays in the page', async () => {
    await page.viewport(width, 4000);
    setLook(look, scheme);
    const screen = await render(
      <>
        <MermaidBlock text={login} />
        <MermaidBlock text={login} title="Live" defaultView="live" aside={<span>Draft</span>} />
        <MermaidBlock text={samples['sequence'] ?? ''} />
        <MermaidBlock text={login} title="Text" defaultView="source" />
        <MermaidBlock text="flowchart LR\n a --> [" />
      </>,
    );
    await ready(screen.container);
    expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(width);
    expect(cutEdges()).toEqual([]);
    await expectNoFaults();
  });
});

test('on a phone, the head has one line if its title is only the kind', async () => {
  await page.viewport(374, 1200);
  const screen = await render(
    <>
      <MermaidBlock id="kind" text={login} />
      <MermaidBlock id="own" text={login} title="The way in" />
      <MermaidBlock id="alone" text={login} views={['picture']} />
    </>,
  );
  await ready(screen.container);
  const part = (id: string, name: string): DOMRect =>
    find(screen.container, `#${id} .nd-diagram-${name}`).getBoundingClientRect();
  await expect.poll(() => part('kind', 'head').height).toBeLessThan(48);
  // A screen reader still reads it.
  expect(part('kind', 'title').width).toBeLessThanOrEqual(1);
  await expect.element(page.getByText('Flowchart').first()).toBeInTheDocument();
  // A real title stays, and so does the kind if it has room.
  expect(part('own', 'title').width).toBeGreaterThan(60);
  expect(part('alone', 'title').width).toBeGreaterThan(60);
  expect(part('alone', 'head').height).toBeLessThan(48);
  await expectNoFaults();
  await page.viewport(900, 1200);
  await expect.poll(() => part('kind', 'title').width).toBeGreaterThan(60);
});

test('from right to left, the head and the graph turn around', async () => {
  document.documentElement.dir = 'rtl';
  const screen = await render(<MermaidBlock text={'flowchart LR\n a --> b'} defaultView="live" />);
  await ready(screen.container);
  const [a, b] = ['a', 'b'].map((name) => nodeOf(screen.container, name).getBoundingClientRect().x);
  const [title, buttons] = ['.nd-diagram-title', '.nd-diagram-buttons'].map(
    (name) => find(screen.container, name).getBoundingClientRect().x,
  );
  document.documentElement.removeAttribute('dir');
  expect(b ?? 0).toBeLessThan(a ?? 0);
  expect(buttons ?? 0).toBeLessThan(title ?? 0);
});

test('in a `ViewerPlace`, the large view stands in the place of the content', async () => {
  const screen = await render(
    <div className="test-place">
      <ViewerPlace foot={<input aria-label="Message" />}>
        <MermaidBlock text={login} />
      </ViewerPlace>
    </div>,
  );
  find(screen.container, '.test-place').style.height = '800px';
  await ready(screen.container);
  await userEvent.click(find(screen.container, '.nd-diagram-press'));
  const viewer = screen.getByRole('dialog', { name: 'Flowchart' });
  await expect.element(viewer, slow).toBeVisible();
  expect(document.querySelector('.nd-backdrop')).toBeNull();
  const place = find(screen.container, '.nd-viewer-place').getBoundingClientRect();
  expect(find(document.body, '.nd-viewer-over').getBoundingClientRect().height).toBe(place.height);
  const percent = (): number => Number.parseInt(find(document.body, '.nd-viewer-percent').textContent, 10);
  // The drawing gets its size when the browser has measured the box.
  await expect.poll(percent).toBeGreaterThan(0);
  const box = find(document.body, '.nd-viewer-box').getBoundingClientRect();
  const drawing = find(document.body, '.nd-viewer-box .nd-graph-drawing').getBoundingClientRect();
  // All of it is in view, in the middle.
  expect(drawing.top).toBeGreaterThanOrEqual(box.top + 15);
  expect(drawing.bottom).toBeLessThanOrEqual(box.bottom - 15);
  expect(drawing.left + drawing.width / 2).toBeCloseTo(box.left + box.width / 2, 0);
  const first = percent();
  await userEvent.keyboard('+');
  expect(percent()).toBeGreaterThan(first);
  await screen.getByRole('button', { name: 'Fit' }).click();
  expect(percent()).toBe(first);
  await expect.element(screen.getByRole('link')).not.toBeInTheDocument();
  await expect.element(screen.getByRole('textbox', { name: 'Message' })).toBeVisible();
  await expectNoFaults();
  await userEvent.keyboard('{Escape}');
  await expect.element(viewer).not.toBeInTheDocument();
  await expect.element(screen.getByRole('button', { name: 'Large view' })).toHaveFocus();
});
