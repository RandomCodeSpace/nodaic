import type { ReactElement, ReactNode } from 'react';
import { kindOf } from './closed.ts';
import type { Links } from './data.ts';
import { spoken } from './parts.tsx';
import type { GraphGroup, GraphNode } from './types.ts';
import type { GraphWords } from './words.ts';

export interface GraphListProps {
  nodes: readonly GraphNode[];
  groups: readonly GraphGroup[];
  links: Links;
  words: GraphWords;
  selected: ReadonlySet<string>;
  /** The nodes to show, if the graph is too large for a complete list. */
  only?: { ids: readonly string[]; inView: number } | undefined;
  /** With it, each node is a button. A screen reader finds it, and the Tab key goes past it. */
  onOpen?: ((id: string) => void) | undefined;
}

/** What a screen reader says about a node: its name, and what the picture shows with colors and forms. */
export function describe(
  { label, detail, kind: what, group }: GraphNode,
  groups: ReadonlyMap<string, string>,
  words: GraphWords,
  selected: boolean,
): string {
  const around = groups.get(group ?? '');
  const kind = kindOf(what);
  return [
    spoken(label),
    kind && words.kinds[kind],
    detail,
    around !== undefined && words.inGroup(around),
    selected && words.selected,
  ]
    .filter(Boolean)
    .join(', ');
}

/** The names of the groups by their id. */
export function groupNames(groups: readonly GraphGroup[]): ReadonlyMap<string, string> {
  return new Map(groups.map(({ id, label }) => [id, spoken(label)]));
}

/** The graph as text, for a screen reader. */
export function GraphList({
  nodes,
  groups,
  links,
  words,
  selected,
  only,
  onOpen,
}: GraphListProps): ReactElement {
  const shown = only ? only.ids.flatMap((id) => nodes[links.index.get(id) ?? -1] ?? []) : nodes;
  const names = groupNames(groups);
  const wanted = new Set([...shown.map(({ id }) => id), ...names.keys()]);
  const targets = new Map<string, string[]>();
  for (const { edge, to } of links.links) {
    if (!wanted.has(edge.from)) continue;
    const extra = [edge.label && spoken(edge.label), edge.open && words.notYet].filter(Boolean).join(', ');
    const target = nodes[to];
    const name = (target ? spoken(target.label) : (names.get(edge.to) ?? '')) + (extra && ` (${extra})`);
    targets.set(edge.from, [...(targets.get(edge.from) ?? []), name]);
  }
  const goes = (id: string): ReactNode => {
    const to = targets.get(id);
    return to && <> {words.goesTo(to.join(', '))}</>;
  };
  return (
    <div
      className="nd-hidden nd"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
      role="group"
      aria-label={words.contents}
    >
      {only && <p>{words.some(shown.length, only.inView, nodes.length)}</p>}
      <ul>
        {shown.map((node) => {
          const text = describe(node, names, words, selected.has(node.id));
          return (
            <li key={node.id}>
              {onOpen ? (
                <button type="button" tabIndex={-1} onClick={() => onOpen(node.id)}>
                  {text}
                </button>
              ) : (
                text
              )}
              {goes(node.id)}
            </li>
          );
        })}
        {/* A group is in the names of its nodes. It is here if it has a connection of its own. */}
        {groups.map(({ id, parent }) =>
          targets.has(id) || (names.has(parent ?? '') && !only) ? (
            <li key={`group ${id}`}>
              {[
                names.get(id),
                words.group,
                names.has(parent ?? '') && words.inGroup(names.get(parent ?? '') ?? ''),
              ]
                .filter(Boolean)
                .join(', ')}
              {goes(id)}
            </li>
          ) : null,
        )}
      </ul>
    </div>
  );
}
