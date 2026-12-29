import type { ReactElement } from 'react';
import type { Links } from './data.ts';
import type { GraphNode } from './types.ts';
import type { GraphWords } from './words.ts';

export interface GraphListProps {
  nodes: readonly GraphNode[];
  links: Links;
  words: GraphWords;
  selected: ReadonlySet<string>;
  /** The nodes to show, if the graph is too large for a complete list. */
  only?: { ids: readonly string[]; inView: number } | undefined;
  /** With it, each node is a button. A screen reader finds it, and the Tab key goes past it. */
  onOpen?: ((id: string) => void) | undefined;
}

/** The graph as text, for a screen reader. */
export function GraphList({ nodes, links, words, selected, only, onOpen }: GraphListProps): ReactElement {
  const shown = only ? only.ids.flatMap((id) => nodes[links.index.get(id) ?? -1] ?? []) : nodes;
  const wanted = new Set(shown.map(({ id }) => id));
  const targets = new Map<string, string[]>();
  for (const { edge, to } of links.links) {
    if (!wanted.has(edge.from)) continue;
    const extra = [edge.label, edge.open && words.notYet].filter(Boolean).join(', ');
    const name = (nodes[to]?.label ?? '') + (extra && ` (${extra})`);
    targets.set(edge.from, [...(targets.get(edge.from) ?? []), name]);
  }
  return (
    <div
      className="nd-hidden"
      // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- a `fieldset` is for form controls
      role="group"
      aria-label={words.contents}
    >
      {only && <p>{words.some(shown.length, only.inView, nodes.length)}</p>}
      <ul>
        {shown.map(({ id, label, detail }) => {
          const names = targets.get(id);
          const text = [label, detail, selected.has(id) && words.selected].filter(Boolean).join(', ');
          return (
            <li key={id}>
              {onOpen ? (
                <button type="button" tabIndex={-1} onClick={() => onOpen(id)}>
                  {text}
                </button>
              ) : (
                text
              )}
              {names && <> {words.goesTo(names.join(', '))}</>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
