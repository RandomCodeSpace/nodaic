import { renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { arrange } from '../src/mermaid/arrange.ts';
import { draw } from '../src/mermaid/draw.ts';
import { readForPicture } from '../src/mermaid/flowchart.ts';
import { DiagramError, faultOf, limitsOf } from '../src/mermaid/fault.ts';
import { guessSize } from '../src/mermaid/guess.ts';
import { toneFor, toneOfStyles } from '../src/color.ts';
import { Mermaid, MermaidPicture, readFlowchart } from '../src/mermaid/index.ts';
import { keyOf, Recent } from '../src/mermaid/recent.ts';
import { english } from '../src/words.ts';
import { parse, render } from 'pele';
import { boundsOf, boxOf } from '../src/geometry.ts';
import { real } from './mermaid-real.ts';
import { samples } from './mermaid-samples.ts';

const job = (count: number) => ({
  nodes: Array.from({ length: 20 }, (_, at) => ({ id: String(at), label: 'x' })),
  edges: Array.from({ length: count }, (_, at) => ({
    id: String(at),
    from: String(at % 20),
    to: String((at * 7 + 1) % 20),
  })),
  groups: [],
  gap: 36,
  sideGap: 28,
  direction: 'down' as const,
});

describe('the limits', () => {
  test('an application can only make them smaller', () => {
    expect(limitsOf(undefined)).toEqual({ text: 100_000, edges: 1000 });
    expect(limitsOf({ text: 5_000_000, edges: 50 })).toEqual({ text: 100_000, edges: 50 });
    expect(limitsOf({ text: Number.NaN, edges: -5 })).toEqual({ text: 100_000, edges: 1000 });
  });

  test('a flowchart with too many connections has a reason', () => {
    const text = `flowchart TD\n${Array.from({ length: 1001 }, (_, at) => `a${String(at)} --> b`).join('\n')}`;
    let fault: unknown;
    try {
      readFlowchart(text);
    } catch (error) {
      fault = error;
    }
    expect(faultOf(fault, english)).toMatchObject({ kind: 'limit' });
  });

  test('the reason is one line with 200 characters or less', () => {
    const long = Object.assign(new Error(`Wrong\n   at x\n----^\n${'word '.repeat(100)}`), { line: 7 });
    const { message, line, kind } = faultOf(long, english);
    expect(message.length).toBeLessThanOrEqual(200);
    expect(message).not.toMatch(/\n|\^/);
    expect([line, kind]).toEqual([7, 'syntax']);
    expect(faultOf(new DiagramError('time', (words) => words.tooSlow(10)), english)).toEqual({
      kind: 'time',
      message: 'It needs more than 10 seconds.',
      line: undefined,
    });
    expect(faultOf('text', english).message).toBe('text');
  });

  test('without a worker, the page draws only what it can do quickly', async () => {
    expect((await arrange(job(60))).nodes).toHaveLength(20);
    await expect(arrange(job(400))).rejects.toBeInstanceOf(DiagramError);
  });
});

describe('the memory for drawings', () => {
  test('forgets the one that nobody used for the longest time', () => {
    const recent = new Recent<number>(2);
    recent.set('a', 1);
    recent.set('b', 2);
    expect(recent.get('a')).toBe(1);
    recent.set('c', 3);
    expect([recent.get('a'), recent.get('b'), recent.get('c')]).toEqual([1, undefined, 3]);
  });

  test('two texts have two keys', () => {
    const keys = Array.from({ length: 20_000 }, (_, at) => keyOf(`flowchart LR\n a --> b${String(at)}`));
    expect(new Set(keys).size).toBe(keys.length);
  });
});

/** The height of the drawing in a column of this width, as `Mermaid` shows it. */
const shown = ({ width, height }: { width: number; height: number }, column: number): number =>
  height * Math.max(0.7, Math.min(1, column / width));

test('the guess for the height is good for most diagrams', () => {
  const off: string[] = [];
  for (const [kind, text] of Object.entries(samples)) {
    let size: { width: number; height: number };
    if (kind === 'flowchart') size = boundsOf(readForPicture(text).chart.nodes.map(boxOf));
    else size = draw(text, { parse, render });
    const [guess, height] = [shown(guessSize(text), 720), shown(size, 720)];
    // What is larger than its place shows only a part of it.
    const far = Math.abs(Math.min(480, guess) - Math.min(480, height));
    if (far > 110) off.push(`${kind}: ${guess.toFixed()} and not ${height.toFixed()}`);
  }
  // Kinds that an assistant seldom writes have one common guess.
  expect(off.length, off.join('\n')).toBeLessThanOrEqual(3);
});

describe('the colors of an author', () => {
  test.each([
    ['#f44336', 'danger'],
    ['red', 'danger'],
    ['#ffcccc', 'danger'],
    ['#ffebee', 'danger'],
    ['orange', 'warning'],
    ['#ff8c00', 'attention'],
    ['#fff3cd', 'warning'],
    ['#e8f5e9', 'success'],
    ['#9f9', 'success'],
    ['hsl(120, 60%, 40%)', 'success'],
    ['#e1f5fe', 'info'],
    ['#bbf', 'info'],
    ['purple', 'info'],
    ['#f9f', 'info'],
    ['rgb(120, 120, 120)', 'neutral'],
    ['#ccc', 'neutral'],
    ['white', undefined],
    ['#333', undefined],
    ['transparent', undefined],
    ['not a color', undefined],
  ])('%s is %s', (color, tone) => {
    expect(toneFor(color)).toBe(tone);
  });

  test('the ground counts more than the line, and grey less than a color', () => {
    expect(toneOfStyles(['fill:#f96', 'stroke:#0a0'])).toBe('attention');
    expect(toneOfStyles(['fill:#fff', 'stroke: #0a0', 'stroke-width:4px'])).toBe('success');
    expect(toneOfStyles(['fill:#ddd', 'stroke:#c00'])).toBe('danger');
    expect(toneOfStyles(['fill:#fff', 'color:#fff'])).toBeUndefined();
  });

  test.each([
    [
      'class',
      'classDiagram\n class A\n class B\n A --> B\n style A fill:#e8f5e9,stroke:#2e7d32,color:#fff',
      'success',
    ],
    ['state', 'stateDiagram-v2\n A --> B\n classDef bad fill:#f00,color:white\n class B bad', 'danger'],
    ['sequence', 'sequenceDiagram\n rect rgb(200, 255, 200)\n A->>B: x\n end', 'success'],
    ['quadrant', 'quadrantChart\n B: [0.5, 0.5] color: #ff3300', 'danger'],
    ['block', 'block-beta\n a\n style a fill:#ff0,stroke-width:9px', 'warning'],
  ])('a %s gets tones and no color', (_, text, tone) => {
    const html = renderToString(<MermaidPicture text={text} />);
    expect(html).toContain(`data-tone="${tone}"`);
    expect(html).not.toMatch(/(?:fill|stroke)="(?:#|rgb|red|white|yellow)|stroke-width="9/);
  });

  test('a group and a connection of a flowchart get a tone too', () => {
    const { groups, edges, nodes } = readFlowchart(`flowchart LR
      subgraph S [Outside]
        a --> b
      end
      classDef default fill:#f00
      style S fill:#e3f2fd,stroke:#1565c0
      linkStyle 0 stroke:green,stroke-width:4px`);
    expect(groups[0]?.tone).toBe('info');
    expect(edges[0]?.tone).toBe('success');
    expect(nodes.map(({ tone }) => tone)).toEqual([undefined, undefined]);
  });
});

const labels = (text: string): string[] => readFlowchart(text).nodes.map(({ label }) => label);

describe('small mistakes', () => {
  test.each<[string, string, string[]]>([
    [
      'brackets in a text',
      'flowchart LR\n a[Read (all) files] --> b{Is x > 3?}',
      ['Read (all) files', 'Is x > 3?'],
    ],
    ['a code block', '```mermaid\nflowchart LR\n a[One] --> b[Two]\n```', ['One', 'Two']],
    ['round quotes', 'flowchart LR\n a[“One (1)”] --> b', ['One (1)', 'b']],
    [
      'a round text in a round shape',
      'flowchart LR\n a(Call f(x)) --> b([Done (ok)])',
      ['Call f(x)', 'Done (ok)'],
    ],
    ['a wrong arrow', 'flowchart LR\n a → b', ['a', 'b']],
    ['two nodes on one line', 'flowchart LR\n a[x (1)] -->|y (2)| b[z {3}] & c', ['x (1)', 'z {3}', 'c']],
  ])('%s', (_, text, expected) => {
    expect(labels(text)).toEqual(expected);
  });

  test('a fault that no repair knows says its line', () => {
    expect(() => readFlowchart('flowchart LR\n a[One (1)] --> b\n b --> [')).toThrow(/line 3/);
  });

  test('a correct text does not change', () => {
    expect(labels('flowchart LR\n a["Read “all”"] --> b')).toEqual(['Read “all”', 'b']);
  });
});

describe('the server HTML', () => {
  test('keeps the place free, without the text', () => {
    const html = renderToString(<Mermaid text={samples['sequence'] ?? ''} />);
    expect(html).toMatch(/<svg class="nd-mermaid-space nd" width="1" height="\d{3}"/);
    expect(html).not.toContain('sequenceDiagram');
    expect(html).not.toMatch(/\sstyle=|<(style|script)\b/);
  });

  test('a text that still grows has its own height', () => {
    const html = renderToString(<Mermaid growing text="flowchart LR" />);
    expect(html).not.toContain('nd-mermaid-space');
    expect(html).not.toContain('aria-busy');
  });
});

describe('texts of an assistant', () => {
  test.each(Object.entries(real))('%s draws, without a color of the author', (kind, text) => {
    // The text itself is there for a screen reader.
    const html = renderToString(<MermaidPicture text={text} />).replace(/<figcaption[\s\S]*/, '');
    expect(html).toMatch(/nd-(?:graph|mermaid)-drawing/);
    expect(html).not.toMatch(
      /(?:fill|stroke)="(?:#[\da-f]{3}|rgb)|\sstyle=|<(?:style|script|image)\b|undefined|NaN/i,
    );
    if (kind !== 'flowchart') expect(html).not.toMatch(/&lt;br|fa-share/);
  });

  const titles = ['gantt', 'pie', 'timeline', 'quadrantChart', 'xychart', 'packet', 'radar', 'journey', 'c4'];
  test.each(titles)('the title of %s can be above the drawing and not in it', (kind) => {
    const text = real[kind] ?? '';
    const [full, bare] = [draw(text, { parse, render }), draw(text, { parse, render }, { bare: true })];
    expect(bare.label).toBe(full.label);
    expect(bare.label).toMatch(/\w{4}/);
    const words = (drawing: typeof full): string => renderToString(<svg>{drawing.content}</svg>);
    const [first = ''] = (full.label ?? '').split(' ');
    expect(words(full).split(first).length).toBeGreaterThan(words(bare).split(first).length);
  });
});
