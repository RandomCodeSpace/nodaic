import '../src/styles.css';
import { StrictMode } from 'react';
import { describe, expect, test, vi } from 'vitest';
import { page, server, userEvent } from 'vitest/browser';
import { render } from 'vitest-browser-react';
import { expectNoFaults, setLook } from '../../ui/tests/setup.ts';
import { Mermaid, MermaidPicture } from '../src/mermaid/index.ts';
import { samples } from './mermaid-samples.ts';

const slow = { timeout: 8000 };
vi.setConfig({ testTimeout: 30_000 });

type Color = readonly [number, number, number, number];

const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
function colorOf(value: string): Color {
  if (!canvas) throw new Error('No canvas');
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = value;
  canvas.fillRect(0, 0, 1, 1);
  const [r = 0, g = 0, b = 0, a = 0] = canvas.getImageData(0, 0, 1, 1).data;
  return [r, g, b, a / 255];
}
const over = ([r, g, b, a]: Color, [x, y, z]: Color): Color => [
  r * a + x * (1 - a),
  g * a + y * (1 - a),
  b * a + z * (1 - a),
  1,
];
function light([r, g, b]: Color): number {
  const [x = 0, y = 0, z = 0] = [r, g, b].map((value) => {
    const part = value / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * x + 0.7152 * y + 0.0722 * z;
}
function contrast(a: Color, b: Color): number {
  const [low = 0, high = 0] = [light(a), light(b)].toSorted((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** The color behind the middle of a text: all shapes below it, one on top of the other. */
function behind(text: Element, ground: Color): Color {
  const { x, y, width, height } = text.getBoundingClientRect();
  const all = document.elementsFromPoint(x + width / 2, y + height / 2);
  const shapes = all.filter(
    (element) =>
      element instanceof SVGGeometryElement &&
      element.closest('.nd-mermaid-drawing') !== null &&
      // What comes later in the page is above the text.
      (text.compareDocumentPosition(element) & Node.DOCUMENT_POSITION_PRECEDING) !== 0,
  );
  let color = ground;
  for (const shape of shapes.toReversed()) {
    const { fill, fillOpacity } = getComputedStyle(shape);
    if (fill === 'none' || fill.startsWith('url')) continue;
    let opacity = Number(fillOpacity);
    for (let part: Element | null = shape; part; part = part.parentElement)
      opacity *= Number(getComputedStyle(part).opacity);
    const [r, g, b, a] = colorOf(fill);
    color = over([r, g, b, a * opacity], color);
  }
  return color;
}

describe.each([
  ['paper', 'light'],
  ['paper', 'dark'],
  ['transit', 'light'],
  ['transit', 'dark'],
] as const)('%s %s', (look, scheme) => {
  test('each text has a contrast of 4.5:1 or more', async () => {
    await page.viewport(1400, 1200);
    setLook(look, scheme);
    const faults: string[] = [];
    for (const [kind, text] of Object.entries(samples)) {
      if (kind === 'flowchart') continue;
      const screen = await render(<MermaidPicture text={text} />);
      for (const element of screen.container.querySelectorAll('.nd-mermaid-drawing text')) {
        if (!element.textContent.trim()) continue;
        const color = colorOf(getComputedStyle(element).fill);
        element.scrollIntoView({ block: 'center', inline: 'center' });
        const value = contrast(
          color,
          behind(element, colorOf(getComputedStyle(document.body).backgroundColor)),
        );
        if (value < 4.5) faults.push(`${kind}: "${element.textContent}" ${value.toFixed(2)}`);
      }
      await screen.unmount();
    }
    expect(faults.join('\n')).toBe('');
  });

  test('has no accessibility fault', async () => {
    await page.viewport(1400, 1200);
    setLook(look, scheme);
    await render(
      <>
        {Object.entries(samples).map(([kind, text]) => (
          <MermaidPicture key={kind} text={text} label={kind} />
        ))}
      </>,
    );
    await expectNoFaults();
  });
});

describe('Mermaid', () => {
  test('keeps the place empty, and then shows the diagram', async () => {
    const screen = await render(
      <StrictMode>
        <Mermaid text={samples['sequence'] ?? ''} label="A run" />
      </StrictMode>,
    );
    expect(screen.container.textContent).toBe('');
    await expect.element(screen.getByRole('img', { name: 'A run' }), slow).toBeVisible();
    expect(screen.container.querySelector('pre')).toBeNull();
  });

  test('keeps the last good diagram while the text grows', async () => {
    const faults = vi.fn();
    const start = 'sequenceDiagram\n  A->>B: One';
    const screen = await render(<Mermaid text={start} onFault={faults} />);
    const drawing = screen.getByRole('img');
    await expect.element(drawing, slow).toBeVisible();
    await screen.rerender(<Mermaid text={`${start}\n  B->>`} onFault={faults} />);
    await expect.poll(() => faults.mock.calls.length, slow).toBe(1);
    expect(faults.mock.calls[0]?.[0]).toMatchObject({ line: 3 });
    await expect.element(drawing).toBeVisible();
    await screen.rerender(<Mermaid text={`${start}\n  B->>A: Two`} onFault={faults} />);
    await expect.poll(() => drawing.element().textContent, slow).toContain('Two');
  });

  test('a text that is wrong stays a text', async () => {
    const faults = vi.fn();
    const screen = await render(<Mermaid text="hello <b>world</b>" onFault={faults} />);
    await expect.poll(() => faults.mock.calls.length, slow).toBe(1);
    expect(screen.container.querySelector('code')?.textContent).toBe('hello <b>world</b>');
    expect(screen.container.querySelector('b')).toBeNull();
  });

  test('a flowchart has the form of the graph', async () => {
    const screen = await render(<Mermaid text={samples['flowchart'] ?? ''} />);
    await expect.poll(() => screen.container.querySelectorAll('.nd-graph-node').length, slow).toBe(5);
  });
});

test('a picture that scrolls has a name and a stop of the Tab key, and only while it scrolls', async () => {
  await page.viewport(390, 700);
  setLook('paper', 'light');
  // Both are narrower than a normal column, and wider than a phone.
  const flow = `flowchart TD\n a[Start] --> ${Array.from({ length: 7 }, (_, at) => `b${String(at)}[Step number ${String(at)}]`).join(' & ')}`;
  const messages = 'sequenceDiagram\n A->>B: One\n B->>C: Two\n C->>D: Three\n D->>E: Four\n E->>F: Five';
  const screen = await render(
    <>
      <MermaidPicture text={flow} label="Steps" />
      <MermaidPicture text={messages} label="Messages" />
      <MermaidPicture text={'flowchart LR\n a --> b'} label="Small" />
    </>,
  );
  const boxes = [...screen.container.querySelectorAll<HTMLElement>('.nd-graph-paper')];
  const stops = () => boxes.map((box) => [box.tabIndex, box.getAttribute('role'), box.ariaLabel]);
  await expect.poll(stops, slow).toEqual([
    [0, 'group', 'Steps'],
    [0, 'group', 'Messages'],
    [-1, null, null],
  ]);
  await expectNoFaults();
  const [first] = boxes;
  if (first && CSS.supports('animation-timeline: scroll()')) {
    const edge = (): number => Number.parseFloat(getComputedStyle(first).getPropertyValue('--nd-fade-end'));
    await expect.poll(edge, slow).toBeGreaterThan(24);
  }
  first?.focus();
  await userEvent.keyboard('{ArrowRight}{ArrowRight}');
  // WebKit without a window on a Mac scrolls nothing with a key, also not on a plain page.
  if (!(navigator.platform.startsWith('Mac') && server.browser === 'webkit'))
    await expect.poll(() => first?.scrollLeft ?? 0, slow).toBeGreaterThan(0);
  // On a wide page nothing scrolls. The box with the focus keeps it.
  await page.viewport(1200, 700);
  await expect.poll(() => stops().map(([stop]) => stop), slow).toEqual([0, -1, -1]);
  expect(document.activeElement).toBe(first);
});

test.each(['paper', 'transit'])(
  'a person in a sequence has one line from the head to the feet, in %s',
  async (look) => {
    setLook(look, 'light');
    const screen = await render(<MermaidPicture text={samples['sequence'] ?? ''} />);
    const parts = [...screen.container.querySelectorAll('.pele-actor-actor > :is(circle, path)')];
    expect(parts.length).toBeGreaterThanOrEqual(4);
    const styles = new Set(
      parts.map((part) => {
        const { stroke, strokeWidth, filter } = getComputedStyle(part);
        return [stroke, strokeWidth, filter].join(' ');
      }),
    );
    expect(styles.size).toBe(1);
  },
);

test('a picture that is a little too wide shows complete in a column, and scrolls on a phone', async () => {
  setLook('paper', 'light');
  await page.viewport(560, 900);
  const screen = await render(<MermaidPicture text={samples['gantt'] ?? ''} />);
  const box = screen.container.querySelector('.nd-graph-paper');
  if (!box) throw new Error('There is no picture.');
  expect(box.scrollWidth).toBeLessThanOrEqual(box.clientWidth + 1);
  await page.viewport(390, 900);
  expect(box.scrollWidth).toBeGreaterThan(box.clientWidth + 20);
});
