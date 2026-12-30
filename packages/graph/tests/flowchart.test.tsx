import { renderToStaticMarkup, renderToString } from 'react-dom/server';
import { describe, expect, test } from 'vitest';
import { boxOf, edgeShape, flowOf, panelsOf, type Box } from '../src/geometry.ts';
import { Graph, GraphPicture } from '../src/index.ts';
import { layoutGraph } from '../src/layout.ts';
import { readFlowchart } from '../src/mermaid/index.ts';
import { labelSize, textWidth } from '../src/text.ts';
import { inside, labelsOf, pointsOf } from './lines.ts';

test('reads the nodes, the connections, the direction and the title', () => {
  const { nodes, edges, direction, label } = readFlowchart(
    'flowchart LR\n accTitle: Steps\n A[First] -->|run| B[Last]\n B <--> C\n C --- A',
  );
  expect(label).toBe('Steps');
  expect(direction).toBe('right');
  expect(nodes.map(({ id, label: name }) => [id, name])).toEqual([
    ['A', 'First'],
    ['B', 'Last'],
    ['C', 'C'],
  ]);
  expect(edges.map(({ from, to, label: name, arrow }) => [from, to, name, arrow])).toEqual([
    ['A', 'B', 'run', 'end'],
    ['B', 'C', undefined, 'both'],
    ['C', 'A', undefined, undefined],
  ]);
});

test('says what is wrong', () => {
  expect(() => readFlowchart('sequenceDiagram\n A->>B: hello')).toThrow('Use a Mermaid flowchart');
  expect(() => readFlowchart('flowchart LR\n A[ --> B')).toThrow(/line 2/);
});

const directions = ['LR', 'RL', 'TB', 'BT'] as const;

/** The place of each node, and the server HTML of the picture. */
function draw(text: string) {
  const { label: _, description: __, ...graph } = readFlowchart(text);
  const boxes = new Map(graph.nodes.map((node) => [node.id, boxOf(node)]));
  const panels = panelsOf(graph.groups, graph.nodes, graph.nodes.map(boxOf));
  const html = renderToStaticMarkup(<GraphPicture label="Steps" {...graph} />);
  return { ...graph, boxes, panels, html };
}

const overlap = (a: Box, b: Box): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const step = (way: string): [number, number] => {
  const { boxes } = draw(`flowchart ${way}\n a --> b`);
  const [a, b] = [boxes.get('a'), boxes.get('b')];
  return [Math.sign((b?.x ?? 0) - (a?.x ?? 0)), Math.sign((b?.y ?? 0) - (a?.y ?? 0))];
};

const space = (line: string): number => {
  const { boxes } = draw(`flowchart LR\n a ${line} b`);
  return (boxes.get('b')?.x ?? 0) - (boxes.get('a')?.x ?? 0);
};

const shop = `
  subgraph shop [Shop of the customer]
    order(Order) --> pay{Paid?}
    subgraph bank [Bank]
      card[(Cards)] --> check[Check]
    end
    pay -->|ask| card
  end
  subgraph store
    pack[Pack] --> send([Send])
  end
  check -->|yes| pack
  shop --> store
  send --> home[Home]
  bank -.-> log[[Log]]`;

describe.each(directions)('groups in the direction %s', (way) => {
  const { groups, nodes, edges, boxes, panels, html } = draw(`flowchart ${way}${shop}`);

  test('have a title and can be in each other', () => {
    expect(groups).toEqual([
      { id: 'bank', label: 'Bank', parent: 'shop' },
      { id: 'shop', label: 'Shop of the customer' },
      { id: 'store', label: 'store' },
    ]);
    // A group with a connection is not also a node.
    expect(nodes.map(({ id }) => id).toSorted()).toEqual(
      ['order', 'pay', 'card', 'check', 'pack', 'send', 'home', 'log'].toSorted(),
    );
    expect(html.match(/<rect class="nd-graph-panel nd"/g)).toHaveLength(3);
    expect(html).toMatch(/<text class="nd-graph-title nd"[^>]*><tspan[^>]*>Shop of the customer</);
  });

  test('contain their own nodes, and no other ones', () => {
    const own: Record<string, string[]> = {
      shop: ['order', 'pay', 'card', 'check'],
      bank: ['card', 'check'],
      store: ['pack', 'send'],
    };
    for (const panel of panels)
      for (const [id, box] of boxes) expect(overlap(panel, box), id).toBe(own[panel.id]?.includes(id));
    const [store, big] = ['store', 'shop'].map((id) => panels.find((panel) => panel.id === id));
    expect(store && big && overlap(store, big)).toBe(false);
  });

  test('keep the space of their title free from nodes and from the text of a line', () => {
    for (const { x, y, width } of panels) {
      const title = { x, y, width, height: 21 };
      for (const [id, box] of boxes) expect(overlap(title, box), id).toBe(false);
    }
    // The titles come after all lines.
    expect(html.lastIndexOf('nd-graph-line')).toBeLessThan(html.indexOf('nd-graph-title'));
  });

  test('can have connections', () => {
    expect(edges.map(({ from, to }) => `${from} ${to}`)).toEqual(
      expect.arrayContaining(['shop store', 'bank log']),
    );
    expect(html.match(/class="nd-graph-edge nd"/g)).toHaveLength(edges.length);
    const [from, to] = ['shop', 'store'].map((id) => panels.find((panel) => panel.id === id));
    if (!from || !to) throw new Error('No panel');
    const { ends } = edgeShape(
      'metro',
      flowOf(readFlowchart(`flowchart ${way}\n a`).direction, false),
      from,
      to,
    );
    for (const [index, panel] of [from, to].entries()) {
      const { x = 0, y = 0 } = ends[index] ?? {};
      expect([panel.x, panel.x + panel.width, panel.y, panel.y + panel.height]).toContain(
        way === 'LR' || way === 'RL' ? x : y,
      );
    }
  });

  test('are in the text for a screen reader', () => {
    const text = html.slice(html.indexOf('<figcaption'));
    expect(text).toContain('Shop of the customer');
    expect(text).toMatch(/Cards, store, in Bank/);
    expect(text).toMatch(/Goes to store/);
  });
});

test('a group without a node, or with an unknown parent, is no fault', () => {
  const nodes = [{ id: 'a', label: 'A', group: 'one', position: { x: 0, y: 0 } }];
  const groups = [
    { id: 'one', label: 'One', parent: 'two' },
    { id: 'two', label: 'Two', parent: 'one' },
    { id: 'empty', label: 'Empty', parent: 'nothing' },
  ];
  const html = renderToStaticMarkup(
    <GraphPicture label="Steps" nodes={nodes} edges={[{ from: 'a', to: 'empty' }]} groups={groups} />,
  );
  expect(html).toContain('One');
  expect(html).not.toContain('NaN');
  expect(layoutGraph(nodes, [], { groups }).nodes).toHaveLength(1);
});

test('each direction goes its own way', () => {
  expect(['LR', 'RL', 'TB', 'TD', 'BT'].map(step)).toEqual([
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, 1],
    [0, -1],
  ]);
  expect(directions.map((way) => readFlowchart(`flowchart ${way}\n a --> b`).direction)).toEqual([
    'right',
    'left',
    'down',
    'up',
  ]);
});

test('a line of the metro map enters its station straight, also in a graph that goes down', () => {
  for (const way of directions) {
    const { html, boxes, edges, direction } = draw(`flowchart ${way}${shop}`);
    const lines = [...html.matchAll(/<g class="nd-graph-metro nd"><path[^>]* d="([^"]+)"/g)].map(
      ([, d = '']) => pointsOf(d),
    );
    const across = way === 'LR' || way === 'RL' ? 1 : 0;
    for (const [index, { from, to }] of edges.entries()) {
      if (!boxes.has(from) || !boxes.has(to)) continue;
      const line = lines[index] ?? [];
      const end = line.at(-1) ?? [0, 0];
      // The station and its arrow need 31 pixels.
      const last = line.filter((point) => Math.hypot(point[0] - end[0], point[1] - end[1]) < 29);
      for (const point of last)
        expect(point[across], `${direction} ${from} ${to}`).toBeCloseTo(end[across], 1);
    }
  }
});

test('the form of a node becomes a kind', () => {
  const { nodes, html } = draw(`flowchart LR
    a{A} --> b[(B)] --> c([C]) --> d((D)) --> e(((E))) --> f[/F/] --> g[[G]] --> h{{H}} --> i[/I\\]
    j@{ shape: doc, label: "J" } --> k[K] --> l>L] --> m(M)
    n@{ shape: cloud, label: "N" }`);
  expect(nodes.map(({ id, kind }) => [id, kind])).toEqual([
    ['a', 'decision'],
    ['b', 'store'],
    ['c', 'terminal'],
    ['d', 'circle'],
    ['e', 'double-circle'],
    ['f', 'data'],
    ['g', 'subroutine'],
    ['h', 'preparation'],
    ['i', 'manual'],
    ['j', 'document'],
    ['k', undefined],
    ['l', undefined],
    ['m', undefined],
    ['n', undefined],
  ]);
  expect(html.match(/class="nd-icon nd"/g)).toHaveLength(10);
  expect(html).toMatch(/A, decision/);
  expect(html).not.toMatch(/D, circle/);
});

test('reads the kinds of lines', () => {
  const { edges, html } = draw(`flowchart LR
    a -.-> b
    a ==> c
    a --- d
    a <--> e
    a --x f
    a --o g
    a x--x h
    a o--o i
    a ----> j
    a ~~~ k`);
  const read = edges.map(({ to, line, arrow, head, length }) => [to, line, arrow, head, length]);
  expect(read).toEqual([
    ['b', 'dotted', 'end', undefined, undefined],
    ['c', 'thick', 'end', undefined, undefined],
    ['d', undefined, undefined, undefined, undefined],
    ['e', undefined, 'both', undefined, undefined],
    ['f', undefined, 'end', 'cross', undefined],
    ['g', undefined, 'end', 'circle', undefined],
    ['h', undefined, 'both', 'cross', undefined],
    ['i', undefined, 'both', 'circle', undefined],
    ['j', undefined, 'end', undefined, 3],
  ]);
  // No arrow: 1. The two forms of the 8 other lines have one path each.
  expect(html.match(/class="nd-graph-arrow nd"/g)).toHaveLength(16);
  expect(html.match(/data-line="dotted"/g)).toHaveLength(1);
  expect(html.match(/data-line="thick"/g)).toHaveLength(1);
});

test('the picture has space for a label that is outside of all nodes', () => {
  for (const way of directions) {
    const { html } = draw(`flowchart ${way}
      A -->|one| B
      A -->|two| B
      A -->|a text with many words| B
      B -->|the way back to the start| A
      C --> B`);
    const [x = 0, y = 0, width = 0, height = 0] = (/viewBox="([^"]+)"/.exec(html)?.[1] ?? '')
      .split(' ')
      .map(Number);
    const area = { x, y, width, height };
    const names = ['one', 'two', 'a text with many words', 'the way back to the start'];
    for (const form of ['curve', 'metro'])
      for (const [at, [left, top]] of labelsOf(html, form).entries()) {
        const half = labelSize(names[at] ?? '').width / 2 - 8;
        const ends = [
          [left - half, top],
          [left + half, top],
        ] as const;
        expect(inside(ends, area), `${way} ${form} ${String(names[at])}`).toHaveLength(2);
      }
  }
});

test('a longer line gets more space', () => {
  expect(space('--->')).toBeGreaterThan(space('-->'));
  expect(space('---->')).toBeGreaterThan(space('--->'));
});

describe.each(directions)('the labels in the direction %s', (way) => {
  test.each([
    ['two lines', 'A --> B; B -->|yes| C; B -->|no| D; C --> E; D --> E'],
    ['five lines', 'B -->|one| C; B -->|two| D; B -->|three| E; B -->|four| F; B -->|five| G'],
    ['lines that come together', 'C -->|one| B; D -->|two| B; E -->|three| B; F -->|four| B'],
    ['lines between the same nodes', 'A -->|one| B; A -->|two| B; A -->|three| B; B -->|back| A'],
  ])('do not hide each other: %s', (_, text) => {
    const { nodes, edges, direction, html } = draw(`flowchart ${way}\n ${text}`);
    const names = edges.flatMap(({ label }) => label ?? []);
    // The user moved the nodes, or gave the positions: then there are no points of a layout.
    const free = edges.map(({ via: _via, labelAt: _at, ...edge }) => edge);
    const moved = renderToStaticMarkup(
      <GraphPicture label="Steps" nodes={nodes} edges={free} direction={direction} />,
    );
    for (const [name, picture] of Object.entries({ html, moved }))
      for (const form of ['curve', 'metro']) {
        const labels = labelsOf(picture, form);
        expect(labels).toHaveLength(names.length);
        const boxes = labels.map(([x, y], at) => {
          const { width } = labelSize(names[at] ?? '');
          return { x: x - width / 2 + 8, y: y - 6, width: width - 16, height: 12 };
        });
        for (const [at, a] of boxes.entries())
          for (const [other, b] of boxes.entries())
            if (other > at)
              expect(overlap(a, b), `${name} ${form}: ${String(names[at])} ${String(names[other])}`).toBe(
                false,
              );
      }
  });
});

test('a long name and a name with more lines show complete', () => {
  const long = 'The first station with a very long name that needs many lines';
  const { nodes, boxes, html } = draw(
    `flowchart LR\n A["${long}"] --> B["Two<br/>lines"]\n A --> C["Donaudampfschifffahrtsgesellschaft"]\n A --> D`,
  );
  expect(nodes[1]?.label).toBe('Two\nlines');
  const names = [...html.matchAll(/<span class="nd-graph-name nd"[^>]*>(.*?)<\/span><\/(?:div|a)>/g)].map(
    ([, lines = '']) => [...lines.matchAll(/<span>([^<]*)<\/span>/g)].map(([, line = '']) => line.trim()),
  );
  expect(names[0]?.join(' ')).toBe(long);
  expect(names[1]).toEqual(['Two', 'lines']);
  expect(names[2]?.join('')).toBe('Donaudampfschifffahrtsgesellschaft');
  for (const [at, lines] of names.entries()) {
    const { width, height } = [...boxes.values()][at] ?? { width: 0, height: 0 };
    for (const line of lines) expect(textWidth(line, 13, true)).toBeLessThanOrEqual(width - 44);
    // A station is in the middle, with the name above it.
    expect(lines.length * 15).toBeLessThanOrEqual(height / 2 - 13 + 15);
  }
  const all = [...boxes.values()];
  for (const [at, a] of all.entries()) for (const b of all.slice(at + 1)) expect(overlap(a, b)).toBe(false);
  // The normal nodes have no size, so the data stays short.
  expect(nodes[3]).not.toHaveProperty('size');
});

test('a line of the metro map does not go through a wide name in the same column', () => {
  for (const way of ['LR', 'RL']) {
    const { html, boxes } = draw(`flowchart ${way}
      A["The first station with a very long name that needs many lines"] --> B[ok]
      A --> C["The second station also has a long name"]
      A --> D[ok]
      B --> E["The third station also has a long name"]
      C --> F[ok]`);
    const lines = [...html.matchAll(/<g class="nd-graph-metro nd"><path[^>]* d="([^"]+)"/g)].flatMap(
      ([, d = '']) => pointsOf(d),
    );
    for (const id of ['A', 'C', 'E']) {
      const { x = 0, y = 0, width = 0, height = 0 } = boxes.get(id) ?? {};
      const name = { x: x + 22, y: y + height / 2 - 47, width: width - 44, height: 30 };
      expect(inside(lines, name), `${way} ${id}`).toEqual([]);
    }
  }
});

test('cleans the signs of Mermaid from the names', () => {
  const { nodes } = readFlowchart(
    'flowchart LR\n A["`**Bold** and _thin_`"] --> B["fa:fa-car Car #quot;x#quot; #35; <b>b</b>"]',
  );
  expect(nodes.map(({ label }) => label)).toEqual(['Bold and thin', 'Car "x" # b']);
});

describe('a link', () => {
  const text = `flowchart LR
    A --> B --> C --> D --> E --> F
    click A "https://example.org/a?b=1&c=2" "Tip" _blank
    click B href "/docs"
    click C "javascript:alert(1)"
    click D call run()
    click E "//example.org/x"
    click F "https://bank.example@evil.example"`;

  test('makes the node a link in the picture, if the address is complete', () => {
    const { nodes, html } = draw(text);
    expect(nodes.map(({ href }) => href)).toEqual([
      'https://example.org/a?b=1&c=2',
      ...Array.from({ length: 5 }, () => undefined),
    ]);
    // It opens beside the application, and gets nothing from it.
    expect([...html.matchAll(/<a [^>]*?(href=[^>]*)>/g)].map(([, link]) => link)).toEqual([
      'href="https://example.org/a?b=1&amp;c=2" target="_blank" rel="noopener noreferrer"',
    ]);
    // The node without a link stays.
    expect(html).toContain('>E </span>');
    // A link in an image does not exist for a screen reader.
    expect(html).not.toContain('role="img"');
    expect(html).not.toContain('javascript');
  });

  test('of the application is checked too', () => {
    const nodes = [{ id: 'a', label: 'A', href: 'javascript:alert(1)', position: { x: 0, y: 0 } }];
    expect(renderToStaticMarkup(<GraphPicture label="Steps" nodes={nodes} edges={[]} />)).not.toContain(
      '<a ',
    );
  });

  test('of the application can stay in the site', () => {
    const nodes = [{ id: 'a', label: 'A', href: '/docs', position: { x: 0, y: 0 } }];
    const html = renderToStaticMarkup(<GraphPicture label="Steps" nodes={nodes} edges={[]} />);
    expect(html).toContain('href="/docs"');
    expect(html).not.toMatch(/target=|rel=/);
  });

  test('is not in the live graph, because a click selects there', () => {
    const { nodes, edges } = readFlowchart(text);
    expect(renderToString(<Graph label="Steps" nodes={nodes} edges={edges} />)).not.toContain('<a ');
  });
});

test('uses the names of the tones, and the nearest tone for a color of the author', () => {
  const { nodes, edges, html } = draw(`flowchart LR
    A:::success --> B --> C:::mine --> D
    classDef mine fill:#ff00ff,stroke:#123456
    classDef danger fill:#ff0000
    class B danger
    class D mine,warning
    style A fill:#abcdef
    linkStyle 0 stroke:#fedcba`);
  expect(nodes.map(({ tone }) => tone)).toEqual(['success', 'danger', 'info', 'warning']);
  expect(edges.map(({ tone }) => tone)).toEqual(['attention', undefined, undefined]);
  expect(html).not.toMatch(/#(?:ff00ff|123456|ff0000|abcdef|fedcba)|style=/i);
});

test('the server HTML of all kinds obeys a strict content policy', () => {
  const { html } = draw(`flowchart LR${shop}\n click home "https://example.org"`);
  expect(html).not.toMatch(/\sstyle=|<(?:style|script)\b|\son[a-z]+=/);
});

const names = (text: string): string[] =>
  readFlowchart(`flowchart LR\n A["${text}"]`).nodes.map(({ label }) => label);

test('no tag stays in a name, but a comparison does', () => {
  expect(names('<scr<b>ipt>alert(1)</scr</b>ipt>')).toEqual(['alert(1)']);
  expect(names('i<n')).toEqual(['i<n']);
  expect(names('i < 10 and n > 3')).toEqual(['i < 10 and n > 3']);
  const deep = '<a'.repeat(4000) + '>'.repeat(4000);
  const start = performance.now();
  expect(names(`x${deep}`)).toEqual(['x']);
  expect(performance.now() - start).toBeLessThan(1000);
});
