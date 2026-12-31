// The ids that TypeScript knows, and the values that exist.
import type { Tone } from '@nodaic/ui';
import type {
  GraphArrow,
  GraphDirection,
  GraphEdge,
  GraphGroup,
  GraphHead,
  GraphItem,
  GraphKind,
  GraphLine,
} from './types.ts';

/** Where an edge can start and end. */
export type EndOf<Node extends GraphItem, Group extends GraphGroup> = Node['id'] | Group['id'];

/** The ids of the groups. Nodes from a server have any text there, and TypeScript cannot check it. */
type GroupIn<Node, Group extends GraphGroup> = string extends (Node extends { group?: infer Id } ? Id : never)
  ? string
  : Group['id'];

/** Nodes whose `group` is one of the groups. */
export type NodesOf<Node extends GraphItem, Group extends GraphGroup> = readonly (Node & {
  group?: NoInfer<GroupIn<Node, Group>> | undefined;
})[];

/** Groups whose `parent` is one of the groups. */
export type GroupsOf<Group extends GraphGroup> = readonly (Group & {
  parent?: NoInfer<Group['id']> | undefined;
})[];

/** Edges between the nodes and the groups. */
export type EdgesOf<Node extends GraphItem, Group extends GraphGroup> = readonly GraphEdge<
  NoInfer<EndOf<Node, Group>>
>[];

/** An application in JavaScript, or data from a server, can have a value that does not exist. It has no effect. */
function only<Value extends string>(values: Record<Value, true>): (value: unknown) => Value | undefined {
  const isKnown = (value: unknown): value is Value =>
    typeof value === 'string' && Object.hasOwn(values, value);
  return (value) => (isKnown(value) ? value : undefined);
}

export const toneOf = only<Tone>({
  neutral: true,
  info: true,
  work: true,
  success: true,
  warning: true,
  attention: true,
  danger: true,
});
export const kindOf = only<GraphKind>({
  decision: true,
  store: true,
  terminal: true,
  circle: true,
  'double-circle': true,
  document: true,
  data: true,
  subroutine: true,
  preparation: true,
  manual: true,
});
export const lineOf = only<GraphLine>({ dotted: true, thick: true });
export const arrowOf = only<GraphArrow>({ end: true, both: true });
export const headOf = only<GraphHead>({ cross: true, circle: true });
const known = only<GraphDirection>({ right: true, left: true, down: true, up: true });
export const directionOf = (value: unknown): GraphDirection => known(value) ?? 'right';
