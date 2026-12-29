import type { Tone } from '@nodaic/ui';
import { safeHref } from '@nodaic/ui/internal';
import { detectType, parse, register } from 'pele/core';
import flowchart from 'pele/diagrams/flowchart';
import { layoutGraph } from '../layout.ts';
import type { GraphDirection, GraphEdge, GraphGroup, GraphItem, GraphKind, GraphNode } from '../types.ts';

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

/**
 * Reads a Mermaid flowchart, and gives each node a place. Give the result to `Graph` or `GraphPicture`.
 * It throws an error with the line if the text is wrong.
 */
export function readFlowchart(text: string): Flowchart {
  if (detectType(text) !== 'flowchart') throw new Error('Use a Mermaid flowchart.');
  const model = parse(text, { maxEdges: 2000 });
  if (model.type !== 'flowchart') throw new Error('Use a Mermaid flowchart.');
  const direction = directions[model.direction ?? ''] ?? 'down';

  // The parser also makes a node for a group that has a connection.
  const groupIds = new Set(model.subgraphs.map(({ id }) => id));
  const parents = new Map(model.subgraphs.flatMap(({ id, nodes }) => nodes.map((node) => [node, id])));
  const groups = model.subgraphs.map(({ id, title, labelType }): GraphGroup => {
    const parent = parents.get(id);
    const label = plain(title, labelType === 'markdown') || id;
    return parent === undefined ? { id, label } : { id, label, parent };
  });

  const nodes = [...model.nodes.values()]
    .filter(({ id }) => !groupIds.has(id))
    .map(({ id, text: name = id, labelType, type, classes, link }): GraphItem => {
      const tone = classes.flatMap((names) => names.split(/[\s,]+/)).findLast(isTone);
      const kind = kinds.get(type ?? '');
      const group = parents.get(id);
      const href = safeHref(link);
      const node: GraphItem = { id, label: plain(name, labelType === 'markdown') || id };
      if (tone) node.tone = tone;
      if (kind) node.kind = kind;
      if (group !== undefined) node.group = group;
      if (href) node.href = href;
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
    const tone = edge.classes.flatMap((names) => names.split(/[\s,]+/)).findLast(isTone);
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

  const graph = layoutGraph(nodes, edges, { direction, groups });
  return {
    nodes: graph.nodes,
    edges: graph.edges.filter(({ id = '' }) => !hidden.has(id)),
    groups,
    label: model.accTitle ?? model.title,
    description: model.accDescr,
    direction,
  };
}
