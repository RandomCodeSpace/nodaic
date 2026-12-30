import { cx, safeHref } from '@nodaic/ui/internal';
import type { ReactElement, ReactNode } from 'react';
import { kindOf, lineOf, toneOf } from './closed.ts';
import { isVertical, type EdgeShapes, type Panel, type Shape } from './geometry.ts';
import {
  cardInset,
  isRound,
  labelLetter,
  labelLines,
  lineHeight,
  nameLines,
  nodeSize,
  readingLines,
  textWidth,
} from './text.ts';
import type { GraphDirection, GraphEdge, GraphKind, GraphNode, GraphPoint } from './types.ts';

const kinds: Record<GraphKind, string> = {
  decision: 'M8 2.5L13.5 8 8 13.5 2.5 8z',
  store: 'M3 4.6c0-2.6 10-2.6 10 0v6.8c0 2.6-10 2.6-10 0zM3 4.6c0 2.6 10 2.6 10 0',
  terminal: 'M5.5 4.5h5a3.5 3.5 0 0 1 0 7h-5a3.5 3.5 0 0 1 0-7z',
  circle: 'M13 8A5 5 0 1 1 3 8a5 5 0 0 1 10 0z',
  'double-circle':
    'M13.5 8A5.5 5.5 0 1 1 2.5 8a5.5 5.5 0 0 1 11 0zM10.5 8a2.5 2.5 0 1 1-5 0 2.5 2.5 0 0 1 5 0z',
  document: 'M3.5 3h9v9.2c-3-2-6 1.6-9 0z',
  data: 'M5 4.5h9l-3 7H2z',
  subroutine: 'M2.5 4h11v8h-11zM5 4v8M11 4v8',
  preparation: 'M5 3.8h6L13.8 8 11 12.2H5L2.2 8z',
  manual: 'M2 4.5h12l-2.6 7H4.6z',
};

function KindIcon({ kind }: { kind: GraphKind }): ReactElement {
  return (
    <svg
      className="nd-icon nd"
      viewBox="0 0 16 16"
      width="16"
      height="16"
      aria-hidden="true"
      focusable="false"
    >
      <path d={kinds[kind]} />
    </svg>
  );
}

export interface NodeViewProps {
  node: GraphNode;
  direction: GraphDirection;
  selected: boolean;
  /** The node is a link, if it has an address. Only the picture has links. */
  link?: boolean;
  /** The form for a text to read: the size comes from the name, and nothing is there that says nothing. */
  reading?: boolean;
  /** The number of panels around the node. Panels in panels change between two colors. */
  level?: number;
  /** Own content in place of the label. */
  children?: ReactNode;
}

/** A card or a station. The tokens of the look select the form. */
export function NodeView({
  node,
  direction,
  selected,
  link = false,
  reading = false,
  level = 0,
  children,
}: NodeViewProps): ReactElement {
  const { label, detail, size } = node;
  const down = isVertical(direction);
  const [tone, kind] = [toneOf(node.tone), kindOf(node.kind)];
  // `node.id === 'a' && …` gives `false` for all other nodes. They keep their label.
  const own = children !== undefined && children !== null && typeof children !== 'boolean';
  const icon = node.icon ?? (kind && <KindIcon kind={kind} />);
  const href = link ? safeHref(node.href) : undefined;
  const content = own ? (
    children
  ) : (
    <>
      <span className="nd-graph-mark nd" data-icon={icon ? true : undefined}>
        {icon}
      </span>
      <span className="nd-graph-name nd" title={spoken(label)}>
        {(reading
          ? readingLines(label, node.kind, down, (size ?? nodeSize).width)
          : nameLines(label, detail !== undefined, size)
        ).map((line, at) => (
          // oxlint-disable-next-line react/no-array-index-key -- a line has no other name
          <span key={at}>{line} </span>
        ))}
      </span>
      {detail !== undefined && <span className="nd-graph-detail nd">{detail}</span>}
    </>
  );
  const attributes = {
    className: 'nd-graph-node nd',
    'data-tone': tone,
    'data-direction': down ? 'down' : undefined,
    'data-reading': (reading && !own) || undefined,
    'data-round': (reading && kind && isRound(kind) && !node.icon) || undefined,
    'data-selected': selected || undefined,
    'data-own': own || undefined,
    'data-alone': detail === undefined || undefined,
    'data-ground': ground(level),
  };
  return href === undefined ? (
    <div {...attributes}>{content}</div>
  ) : (
    <a
      {...attributes}
      href={href}
      target={node.target}
      rel={node.target === '_blank' ? 'noopener noreferrer' : undefined}
    >
      {content}
    </a>
  );
}

/**
 * The card of a node for reading. In a graph to the side, a station needs the space above and below it for its name, so
 * the card is less high than the node. It is not in the node: Safari puts such a part at a wrong place in an SVG.
 */
export function CardView({ node, selected }: { node: GraphNode; selected: boolean }): ReactElement {
  const kind = kindOf(node.kind);
  return (
    <div
      className="nd-graph-card nd"
      data-tone={toneOf(node.tone)}
      data-round={(kind && isRound(kind)) || undefined}
      data-selected={selected || undefined}
    />
  );
}

/** The space above and below the card, in pixels. */
export const cardSpace = (node: GraphNode, direction: GraphDirection): number =>
  isVertical(direction) ? 0 : cardInset(node);

/** A panel in a panel has the color of the canvas again. */
function ground(level: number): 'panel' | undefined {
  return level % 2 === 1 ? 'panel' : undefined;
}

/** A name in one line, for a screen reader. */
export function spoken(label: string): string {
  return label.replaceAll('\n', ' ');
}

export function PanelView({ panel }: { panel: Panel }): ReactElement {
  return (
    <rect
      className="nd-graph-panel nd"
      data-ground={ground(panel.level)}
      data-tone={panel.tone}
      x={panel.x}
      y={panel.y}
      width={panel.width}
      height={panel.height}
      rx="12"
    />
  );
}

/**
 * The text of a panel is above the lines. In a graph that goes down it is at the end, because the lines go to
 * the stations at the start.
 */
export function TitleView({ panel, end }: { panel: Panel; end: boolean }): ReactElement {
  return (
    <g transform={`translate(${String(end ? panel.x + panel.width - 12 : panel.x + 12)} 0)`}>
      <text
        className="nd-graph-title nd"
        data-ground={ground(panel.level)}
        data-end={end || undefined}
        data-tone={panel.tone}
        y={panel.y + 6}
      >
        {panel.title.map((line, at) => (
          // oxlint-disable-next-line react/no-array-index-key -- a line has no other name
          <tspan key={at} x="0" dy={lineHeight}>
            {line}
          </tspan>
        ))}
      </text>
    </g>
  );
}

interface EdgeViewProps {
  edge: Pick<GraphEdge, 'tone' | 'open' | 'line'>;
  /** The picture has both forms. The live graph knows the look, and has one. */
  shapes: Partial<EdgeShapes>;
  selected?: boolean;
  /** A different node is selected, and this edge does not touch it. */
  far?: boolean | undefined;
}

function Form({ name, shape }: { name: string; shape: Shape }): ReactElement {
  return (
    <g className={cx(name)}>
      <path className="nd-graph-line nd" d={shape.line} />
      {shape.arrows && <path className="nd-graph-arrow nd" data-head={shape.head} d={shape.arrows} />}
    </g>
  );
}

interface LabelViewProps {
  text: string;
  line?: GraphEdge['line'];
  /** The place of the text for each form. The live graph has one. */
  places: Partial<Record<'curve' | 'metro', GraphPoint & { level: number }>>;
}

/**
 * The text of a connection. It is not in `EdgeView`, because no line must cover it. The zero of its `g` is the middle of
 * the text, and the CSS turns the text around there from right to left: Safari cannot find the middle on its own.
 */
export function LabelView({ text, line, places }: LabelViewProps): ReactElement {
  const lines = labelLines(text);
  return (
    <>
      {(['curve', 'metro'] as const).map((form) => {
        const place = places[form];
        if (!place) return null;
        const top = place.y - (lines.length * lineHeight) / 2;
        const back = Math.min(...lines.map((part) => textWidth(part, labelLetter))) - 4;
        return (
          <g
            key={form}
            className={cx(`nd-graph-${form}`)}
            data-ground={ground(place.level)}
            transform={`translate(${String(place.x)} 0)`}
          >
            {/* The line must not show between two lines of the text, or above it. */}
            {(lines.length > 1 || line === 'thick') && (
              <rect
                className="nd-graph-label-back nd"
                x={back / -2}
                y={top}
                width={back}
                height={lines.length * lineHeight}
              />
            )}
            <text className="nd-graph-label nd" y={top - 4}>
              {lines.map((part, at) => (
                // oxlint-disable-next-line react/no-array-index-key -- a line has no other name
                <tspan key={at} x="0" dy={lineHeight}>
                  {part}
                </tspan>
              ))}
            </text>
          </g>
        );
      })}
    </>
  );
}

/** The look shows one of the forms, so server HTML is correct in each look. */
export function EdgeView({ edge, shapes, selected = false, far = false }: EdgeViewProps): ReactElement {
  return (
    <g
      className="nd-graph-edge nd"
      data-tone={toneOf(edge.tone)}
      data-open={edge.open || undefined}
      data-line={lineOf(edge.line)}
      data-selected={selected || undefined}
      data-far={far || undefined}
    >
      {shapes.curve && <Form name="nd-graph-curve" shape={shapes.curve} />}
      {shapes.metro && <Form name="nd-graph-metro" shape={shapes.metro} />}
    </g>
  );
}
