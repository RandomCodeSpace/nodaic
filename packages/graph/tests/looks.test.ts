import { expect, test } from 'vitest';
import * as library from 'pele';
import { draw } from '../src/mermaid/draw.ts';
import { parseFlowchart } from '../src/mermaid/flowchart.ts';
import { guessSize } from '../src/mermaid/guess.ts';
import { kindOf } from '../src/mermaid/kind.ts';
import { timeOf } from '../../ui/tests/time.ts';

// A line that only says how something looks must never stop a drawing.

const looks = [
  'style',
  'style A',
  'style A fill',
  'style A fill:',
  'style A fill:rgb(255,0,0)',
  'style A fill:rgba(255, 0, 0, .5), stroke: hsl(1 2% 3%)',
  'style A fill:url(https://evil.example/a)',
  'style A fill:url(',
  'style A fill:linear-gradient(red,blue)',
  'style A "fill:red"',
  'style A fill:#f00;stroke:#000',
  'style A fill:var(--x) !important',
  'style A,B fill:#f00',
  'style A color:"red"',
  'classDef',
  'classDef x',
  'classDef x fill:url(#a),stroke:rgb(1,2,3)',
  'classDef a,b fill:expression(1)',
  'linkStyle',
  'linkStyle 0',
  'linkStyle x stroke:red',
  'linkStyle 99 stroke:red',
  'linkStyle 0 stroke:rgb(1,1,1)',
  'linkStyle default stroke:url(#a)',
  'class',
  'class A',
  'class A x',
  'class A x y z',
  'A:::',
  'A:::x',
  'A:::x:::y',
  'A::: x',
  'A::: x --> B',
  'A[Start]:::big box',
  'A@{ shape: nonsense }',
  '%%{init: {bad}}%%',
  '%%{init: {"theme":"none","themeCSS":"*{background:url(https://evil.example)}"}}%%',
  '%%{wrap',
];

test.each(looks)('a flowchart with `%s` has its nodes', (line) => {
  const texts = [
    `flowchart LR\n A[Start] --> B\n ${line}`,
    line.startsWith('%%')
      ? `${line}\nflowchart LR\n A[Start] --> B`
      : `flowchart LR\n ${line}\n A[Start] --> B`,
  ];
  for (const text of texts) {
    const { nodes, edges } = parseFlowchart(text);
    expect(nodes.map(({ id }) => id).toSorted()).toEqual(['A', 'B']);
    expect(edges.length).toBeGreaterThan(0);
    expect(nodes.find(({ id }) => id === 'A')?.label).toBe('Start');
    expect(JSON.stringify(nodes)).not.toContain('evil');
  }
});

test('one bad line does not take the colors of the others', () => {
  const { nodes } = parseFlowchart(`flowchart LR
    A --> B --> C --> D
    style A fill:rgb(220, 38, 38)
    style B fill:url(#x),stroke:#16a34a
    style C fill:url(#x)
    classDef good fill:hsl(142, 71%, 45%)
    class D good
    style`);
  expect(nodes.map(({ tone }) => tone)).toEqual(['danger', 'success', undefined, 'success']);
});

test('one style for many nodes makes no new node', () => {
  const { nodes } = parseFlowchart('flowchart LR\n A --> B --> C\n style A,B fill:#dc2626;');
  expect(nodes.map(({ id, tone }) => [id, tone])).toEqual([
    ['A', 'danger'],
    ['B', 'danger'],
    ['C', undefined],
  ]);
});

test('settings without an end do not hide the diagram', () => {
  expect(parseFlowchart('%%{init: {"theme":\n "dark"\nflowchart LR\n A --> B').nodes).toHaveLength(2);
});

test('a line with a look takes nothing away that is content', () => {
  const text = 'flowchart LR\n styles[Style] --> class1[Class] --> A["x:::y"]\n A:::';
  expect(parseFlowchart(text).nodes.map(({ label }) => label)).toEqual(['Style', 'Class', 'x:::y']);
});

test.each([
  ['class', 'classDiagram\n class Animal {\n  +run()\n }\n class Dog:::\n Animal <|-- Dog', /Animal.*run/s],
  ['class', 'classDiagram\n class A\n style A fill:url(#x)\n classDef x', /A/],
  ['state', 'stateDiagram-v2\n A --> B\n classDef x fill:url(#a)\n class A', /A.*B/s],
  ['er', 'erDiagram\n A ||--o{ B : has\n style A fill:rgb(1,2,3)', /has/],
  ['block', 'block-beta\n a["One"] b\n style a fill:rgb(1,2,3)\n class a', /One/],
  ['quadrant', 'quadrantChart\n Point: [0.1, 0.2] color: rgb(1,2,3)', /Point/],
  [
    'requirement',
    'requirementDiagram\n requirement a {\n id: 1\n text: Fast\n }\n style a fill:rgb(1,2,3)',
    /Fast/,
  ],
  ['sequence', '%%{init: {"theme"\nsequenceDiagram\n A->>B: Hello', /Hello/],
])('a look does not stop a diagram of the kind %s', (_, text, content) => {
  expect(JSON.stringify(draw(text, library).content)).toMatch(content);
});

const fill = (start: string, part: string, end = ''): string =>
  start + part.repeat((99_000 - start.length - end.length) / part.length) + end;

test('no text needs long, also if somebody wants that', () => {
  const flow = 'flowchart LR\n';
  const texts = [
    ...[
      '\n',
      ' \n',
      ' ',
      '\t',
      ':',
      ':::x ',
      ':::x:::',
      '%%{',
      '%%{\n',
      '"',
      '@{',
      '@{shape:',
      'A[',
      '`',
    ].map((part) => fill(flow, part)),
    ...['(', '[', '{', '()', ',', 'rgb(', ' '].map((part) => fill(`${flow} style A fill:`, part)),
    ...['a,', 'a ,', ' '].flatMap((part) =>
      ['style ', 'class ', 'linkStyle '].map((word) => fill(flow + word, part)),
    ),
    ...['-', '|', ' ', '<', '--', '((', '&'].map((part) => fill(`${flow} A`, part, 'B')),
    ...['\n', ' ', ';', '; ', '#a', '-'].map((part) => fill('sequenceDiagram\n A->>B: x', part)),
    ...['\n', ' \n', '-', '---\n', 'title: x\n', ' title'].map((part) => fill('---\n', part)),
    ...['title ', 'title x\n', ' '].map((part) => fill('pie\n ', part)),
    ...[' ', '<|', '""'].map((part) => fill('classDiagram\n A ', part, 'B')),
    ...['--', '.. '].map((part) => fill('erDiagram\n A ', part)),
    fill('', '```'),
    fill('', '\n'),
  ];
  const slow = texts.flatMap((text) =>
    [
      () => parseFlowchart(text),
      () => draw(text, library, { bare: true }),
      () => guessSize(text),
      () => kindOf(text),
    ].flatMap((work, at) => {
      const time = timeOf(() => {
        try {
          work();
        } catch {
          // A fault is a good answer too.
        }
      });
      return time > 1000 ? [`${String(at)} ${text.slice(0, 40)}: ${String(Math.round(time))} ms`] : [];
    }),
  );
  expect(slow).toEqual([]);
}, 60_000);
