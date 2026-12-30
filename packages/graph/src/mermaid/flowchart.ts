import type { Tone } from '@nodaic/ui';
import { toneOfStyles } from '../color.ts';
import { detectType, parse, register } from 'pele/core';
import flowchart from 'pele/diagrams/flowchart';
import { foreignHref } from '../foreign-href.ts';
import { layoutGraph } from '../layout.ts';
import type { GraphDirection, GraphEdge, GraphGroup, GraphItem, GraphKind, GraphNode } from '../types.ts';
import { isVertical } from '../geometry.ts';
import { readingSize } from '../text.ts';
import type { LayoutJob, Placed } from './arrange.ts';
import { most, type MermaidLimits } from './fault.ts';
import { withRepairs } from './repair.ts';

register(flowchart);

export interface Flowchart {
  /** The title of the diagram, if the text has one. */
  label: string | undefined;
  /** What `accDescr` says. */
  description: string | undefined;
  nodes: GraphNode[];
  edges: GraphEdge[];
  groups: readonly GraphGroup[];
  direction: GraphDirection;
}

/** The names of the shapes in Mermaid, by their meaning. A different shape gets the normal dot. */
const shapes: Record<GraphKind, string> = {
  decision: 'diamond diam decision question rhombus',
  store:
    'cylinder cyl db database h-cyl das horizontal-cylinder lin-cyl disk lined-cylinder bow-rect stored-data bow-tie-rectangle datastore win-pane internal-storage window-pane',
  terminal: 'stadium pill terminal ellipse',
  circle: 'circle circ sm-circ small-circle start',
  'double-circle': 'doublecircle dbl-circ double-circle fr-circ framed-circle stop',
  document:
    'doc document docs documents st-doc stacked-document lin-doc lined-document tag-doc tagged-document',
  data: 'lean_right lean-r lean-right in-out lean_left lean-l lean-left out-in sl-rect manual-input sloped-rectangle curv-trap curved-trapezoid display',
  subroutine: 'subroutine fr-rect framed-rectangle subprocess subproc',
  preparation: 'hexagon hex prepare',
  manual:
    'inv_trapezoid trap-t trapezoid-top inv-trapezoid manual trapezoid trap-b trapezoid-bottom priority',
};
const kinds = new Map(
  Object.entries(shapes).flatMap(([kind, names]) =>
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion -- the keys of the record above
    names.split(' ').map((name) => [name, kind as GraphKind]),
  ),
);

const tones: ReadonlySet<string> = new Set<Tone>(['success', 'warning', 'attention', 'danger', 'info']);
const isTone = (name: string): name is Tone => tones.has(name);

const directions: Partial<Record<string, GraphDirection>> = { LR: 'right', RL: 'left', BT: 'up' };

const entities: Partial<Record<string, string>> = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: '\u00A0',
  semi: ';',
  colon: ':',
  num: '#',
  copy: '©',
  reg: '®',
  hellip: '…',
  mdash: '—',
  ndash: '–',
  rarr: '→',
  larr: '←',
  hearts: '♥',
};

function character(name: string): string | undefined {
  const [, hex, decimal] = /^#(?:x([\da-f]{1,6})|(\d{1,7}))$/i.exec(name) ?? [];
  if (hex === undefined && decimal === undefined) return entities[name];
  const code = hex === undefined ? Number(decimal) : Number.parseInt(hex, 16);
  return code > 31 && code <= 0x10ffff ? String.fromCodePoint(code) : undefined;
}

/** A tag can be in a different tag: `<scr<b>ipt>`. A sign alone stays, for example in `i < 10`. */
function withoutTags(text: string): string {
  let [before, now] = ['', text];
  while (now !== before) {
    before = now;
    now = before.replaceAll(/<\/?[a-z][^<>]*>/gi, '');
  }
  return now;
}

/** The text without the marks of HTML and Markdown. A `<br>` is a line break. */
function plain(text: string, markdown: boolean): string {
  const bare = withoutTags(text.replaceAll(/<br\s*\/?>|\\n/gi, '\n'))
    // An icon of Font Awesome. Its font is not there.
    .replaceAll(/\bfa[a-z]?:fa-[\w-]+\s*/g, '');
  return (
    (
      markdown
        ? bare
            .replaceAll(/(\*\*|\*|`)(?=\S)(.+?)(?<=\S)\1/g, '$2')
            // A name such as `my_long_name` keeps its signs.
            .replaceAll(/(?<!\w)(__|_)(?=\S)(.+?)(?<=\S)\1(?!\w)/g, '$2')
        : bare
    )
      // The parser writes `#9829;` and `#quot;` with these signs.
      .replaceAll(/ﬂ°°(\d+)¶ß/g, '&#$1;')
      .replaceAll(/ﬂ°(\w+)¶ß/g, '&$1;')
      .replaceAll(/&(#?\w+);/g, (all, name: string) => character(name) ?? all)
      .split('\n')
      .map((line) => line.trim())
      .join('\n')
      .trim()
  );
}

/** A flowchart whose nodes have no places yet. */
export interface FlowItems {
  label: string | undefined;
  description: string | undefined;
  nodes: GraphItem[];
  edges: GraphEdge[];
  groups: readonly GraphGroup[];
  direction: GraphDirection;
  /** The edges that only change the places of the nodes. */
  hidden: ReadonlySet<string>;
  /** For a narrow place: less space between the steps, and shorter lines in them. */
  isTight?: boolean;
}

/**
 * `style A,B fill:red` is for two nodes. The parser takes it for one node with this name. The new lines are at the end, so
 * that a fault still says the correct line.
 */
function withOneStyleEach(text: string): string {
  const more: string[] = [];
  const first = text.replaceAll(
    /^[ \t]*style[ \t]+([\w.-]{1,80}(?:,[\w.-]{1,80}){1,50})[ \t]+(\S.{0,300})$/gm,
    (_, ids: string, styles: string) => {
      const [line = '', ...others] = ids.split(',').map((id) => `style ${id} ${styles}`);
      more.push(...others);
      return line;
    },
  );
  return more.length > 0 ? `${first}\n${more.join('\n')}` : text;
}

export function parseFlowchart(text: string, limits: Required<MermaidLimits> = most): FlowItems {
  const model = withRepairs(withOneStyleEach(text), (source) => {
    if (detectType(source) !== 'flowchart') throw new Error('Use a Mermaid flowchart.');
    return parse(source, { limit: limits.text, maxEdges: limits.edges });
  });
  if (model.type !== 'flowchart') throw new Error('Use a Mermaid flowchart.');
  const direction = directions[model.direction ?? ''] ?? 'down';

  // The parser also makes a node for a group that has a connection.
  const groupIds = new Set(model.subgraphs.map(({ id }) => id));
  const parents = new Map(model.subgraphs.flatMap(({ id, nodes }) => nodes.map((node) => [node, id])));
  /** What the author wants to say: a class with the name of a tone, or else the color of a class or of the part. */
  const toneIn = (classes: readonly string[], styles: readonly string[]): Tone | undefined => {
    const names = classes.flatMap((list) => list.split(/[\s,]+/));
    // `default` is for all nodes, so it says nothing about one of them.
    const own = names.flatMap((name) => (name === 'default' ? [] : (model.classes.get(name)?.styles ?? [])));
    return names.findLast(isTone) ?? toneOfStyles([...own, ...styles]);
  };
  const groups = model.subgraphs.map(({ id, title, labelType, classes }): GraphGroup => {
    const tone = toneIn(classes, model.nodes.get(id)?.styles ?? []);
    const parent = parents.get(id);
    const label = plain(title, labelType === 'markdown') || id;
    return { id, label, ...(parent !== undefined && { parent }), ...(tone && { tone }) };
  });

  const nodes = [...model.nodes.values()]
    .filter(({ id }) => !groupIds.has(id))
    .map(({ id, text: name = id, labelType, type, classes, styles, link }): GraphItem => {
      const tone = toneIn(classes, styles);
      const kind = kinds.get(type ?? '');
      const group = parents.get(id);
      const href = foreignHref(link);
      const node: GraphItem = { id, label: plain(name, labelType === 'markdown') || id };
      if (tone) node.tone = tone;
      if (kind) node.kind = kind;
      if (group !== undefined) node.group = group;
      if (href) [node.href, node.target] = [href, '_blank'];
      return node;
    });

  // `~~~` only changes the places of the nodes.
  const hidden = new Set<string>();
  const edges = model.edges.map((edge, index): GraphEdge => {
    const id = edge.id ?? String(index);
    if (edge.stroke === 'invisible') hidden.add(id);
    const type = edge.type ?? '';
    const head = type.endsWith('_cross') ? 'cross' : type.endsWith('_circle') ? 'circle' : undefined;
    const label = plain(edge.text, edge.labelType === 'markdown');
    const line = edge.stroke === 'dotted' || edge.stroke === 'thick' ? edge.stroke : undefined;
    const length = edge.length ?? 1;
    const tone = toneIn(edge.classes, edge.style ?? []);
    return {
      id,
      from: edge.start,
      to: edge.end,
      label: label || undefined,
      arrow: type.startsWith('double_') ? 'both' : type === 'arrow_open' ? undefined : 'end',
      ...(head && { head }),
      ...(line && { line }),
      ...(length > 1 && { length }),
      ...(tone && { tone }),
    };
  });

  return {
    nodes,
    edges,
    groups,
    label: model.accTitle ?? model.title,
    description: model.accDescr,
    direction,
    hidden,
  };
}

/** Three or more connections start or end at one step, so three steps are beside each other. */
function isBroad(edges: readonly GraphEdge[]): boolean {
  const counts = new Map<string, number>();
  for (const { from, to } of edges)
    for (const end of [`from ${from}`, `to ${to}`]) counts.set(end, (counts.get(end) ?? 0) + 1);
  return Math.max(0, ...counts.values()) >= 3;
}

/** Steps with a longer name do not make the others wide. */
const widestStep = { normal: 150, tight: 120, wide: 96 } as const;

/**
 * What a layout needs for a flowchart in a text. Each step is as large as its name, so a flow has space in the direction
 * of its author.
 */
export function readingJob({ nodes, edges, groups, direction, isTight = false }: FlowItems): LayoutJob {
  const down = isVertical(direction);
  const sizes = nodes.map((node) => readingSize(node, down, isTight));
  // Below each other, steps of the same width are calmer, and the stations of a map are in one line.
  // Many of them beside each other have no space for that on a phone.
  const longestName = !isTight ? widestStep.normal : isBroad(edges) ? widestStep.wide : widestStep.tight;
  const width = down
    ? Math.max(0, ...sizes.map((size) => size.width).filter((size) => size <= longestName))
    : 0;
  return {
    nodes: nodes.map((node, at) => {
      const size = sizes[at] ?? readingSize(node, down, isTight);
      return Object.assign({}, node, { size: { ...size, width: Math.max(size.width, width) } });
    }),
    edges,
    groups,
    direction,
    // In a graph to the side, the card is less high than its node.
    ...(down ? { gap: 36, sideGap: isTight ? 14 : 28 } : { gap: 40, sideGap: 12 }),
  };
}

/** The same flowchart from top to bottom, for a narrow place. */
export const turnedItems = (items: FlowItems): FlowItems => ({
  ...items,
  direction: 'down',
  isTight: true,
});

export interface FlowPictures {
  chart: Flowchart;
  /** Only for a flowchart to the side: the one that goes down. */
  turned: Flowchart | undefined;
}

function place(items: FlowItems): Flowchart {
  const { nodes, edges, ...options } = readingJob(items);
  return withPlaces(items, items.direction, layoutGraph(nodes, edges, options));
}

/** The same as `readFlowchart`, for a picture in a text. */
export function readForPicture(text: string): FlowPictures {
  const items = parseFlowchart(text);
  return {
    chart: place(items),
    turned: isVertical(items.direction) ? undefined : place(turnedItems(items)),
  };
}

/** Joins the parts of a flowchart with the places from a layout. */
export function withPlaces(
  { label, description, groups, hidden }: FlowItems,
  direction: GraphDirection,
  { nodes, edges }: Placed,
): Flowchart {
  return {
    label,
    description,
    groups,
    direction,
    nodes,
    edges: edges.filter(({ id = '' }) => !hidden.has(id)),
  };
}

/**
 * Reads a Mermaid flowchart, and gives each node a place. Give the result to `Graph` or `GraphPicture`.
 * It throws an error with the line if the text is wrong.
 */
export function readFlowchart(text: string): Flowchart {
  const items = parseFlowchart(text);
  const { nodes, edges, groups, direction } = items;
  return withPlaces(items, direction, layoutGraph(nodes, edges, { direction, groups }));
}
