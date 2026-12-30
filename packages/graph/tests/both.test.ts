import { describe, expect, test } from 'vitest';
import { layoutGraph } from '../src/layout.ts';
import { layoutWith, type KeptOrder } from '../src/layered.ts';
import { readForPicture } from '../src/mermaid/both.ts';
import { parseFlowchart, readingJob, turnedItems, withPlaces } from '../src/mermaid/flowchart.ts';
import { sizeOf, turnBelow } from '../src/mermaid/plan.ts';
import { real } from './mermaid-real.ts';

const steps = (count: number): string =>
  Array.from({ length: count }, (_, at) => `s${String(at)}`).join(' --> ');
const beside = (count: number): string =>
  Array.from({ length: count }, (_, at) => `b${String(at)}[Read file ${String(at)}]`).join(' & ');

/** With ways back, labels, long lines, groups and lines beside each other. */
const texts = {
  five: `flowchart LR\n ${steps(5)}`,
  left: `flowchart RL\n ${steps(6)}\n s0 --> s4`,
  back: `flowchart LR\n ${steps(6)}\n s4 -->|again| s1\n s0 --> s5\n s2 -->|one| s3\n s2 -.->|two| s3`,
  branches: `flowchart LR\n a --> ${beside(3)}\n b0 & b1 & b2 --> z[(Store)]\n z --> a\n b2 ---> y --> z`,
  groups: `flowchart LR
    subgraph one [First]
      a[Page] --> b[(Local store)]
      subgraph deep [Inside]
        c --> d
      end
    end
    subgraph two [Second]
      e --> f
    end
    a --> e
    f --> c
    b --> two`,
  real: (real['flowchart'] ?? '').replace(/^(\s*(?:flowchart|graph)) \w+/m, '$1 LR'),
};

/** The same without what is the same for both directions. */
function slowly(text: string, isTurned: boolean) {
  const items = parseFlowchart(text);
  const used = isTurned ? turnedItems(items) : items;
  const { nodes, edges, ...options } = readingJob(used);
  return withPlaces(used, used.direction, layoutGraph(nodes, edges, options));
}

describe('the two drawings of a flowchart', () => {
  test.each(Object.entries(texts))('%s: the second layout gives the same places as one alone', (_, text) => {
    const items = parseFlowchart(text);
    const kept: KeptOrder = {};
    const [own, turned] = [items, turnedItems(items)].map((one) => {
      const { nodes, edges, ...options } = readingJob(one);
      return withPlaces(one, one.direction, layoutWith(nodes, edges, options, kept));
    });
    expect(kept.places?.length).toBeGreaterThanOrEqual(items.nodes.length);
    expect(own).toEqual(slowly(text, false));
    expect(turned).toEqual(slowly(text, true));
  });

  test.each([
    ...Object.entries(texts),
    ...[1, 2, 3, 4, 20].map((count) => [`${String(count)} steps`, `flowchart LR\n ${steps(count)}`] as const),
    ...[2, 3, 4, 5, 6, 9].map(
      (count) =>
        [
          `${String(count)} beside`,
          `flowchart LR\n a[A long first name] --> ${beside(count)} --> z`,
        ] as const,
    ),
  ])('%s: it leaves the second drawing out only if nobody can see it', (_, text) => {
    const [own, turned] = [slowly(text, false), slowly(text, true)];
    const below = turnBelow(sizeOf(own), sizeOf(turned));
    const both = readForPicture(text);
    expect(both.chart).toEqual(own);
    expect(both.turned?.below).toBe(below);
    if (below !== undefined) expect(both.turned?.chart).toEqual(turned);
  });

  test('a graph with a different number of nodes does not take the order', () => {
    const nodes = [{ id: 'a' }, { id: 'b' }, { id: 'c' }].map(({ id }) => ({ id, label: id }));
    const edges = [
      { from: 'a', to: 'b' },
      { from: 'a', to: 'c' },
    ] as const;
    expect(layoutWith(nodes, edges, {}, { places: [0] })).toEqual(layoutGraph(nodes, edges));
  });
});
