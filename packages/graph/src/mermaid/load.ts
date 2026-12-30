import { detectType, load as loadKind, parse, render } from 'pele/lazy';
import { arrange } from './arrange.ts';
import { draw, type Drawing } from './draw.ts';
import { DiagramError, type MermaidLimits } from './fault.ts';
import { withRepairs } from './repair.ts';
import type { Flowchart, FlowItems } from './flowchart.ts';

export type Loaded = { chart: Flowchart; items: FlowItems } | { drawing: Drawing };

/** The code of this kind did not come. It is not a mistake in the text. */
async function code<Result>(work: Promise<Result>): Promise<Result> {
  try {
    return await work;
  } catch {
    throw new DiagramError('code', (words) => words.notLoaded);
  }
}

/** Loads the code for this kind of diagram, and draws it. */
export async function load(text: string, limits: Required<MermaidLimits>, bare = false): Promise<Loaded> {
  if (text.length > limits.text) throw new DiagramError('limit', (words) => words.tooLong(limits.text));
  // The text can have the marks of a code block around it.
  const kind = withRepairs(text, (source) => {
    const found = detectType(source);
    if (found === null) throw new DiagramError('syntax', (words) => words.noDiagram);
    return found;
  });
  if (kind === 'flowchart') {
    const { parseFlowchart, withPlaces } = await code(import('./flowchart.ts'));
    const items = parseFlowchart(text, limits);
    const { nodes, edges, groups, direction } = items;
    return { items, chart: withPlaces(items, direction, await arrange({ nodes, edges, groups, direction })) };
  }
  await code(loadKind(kind));
  return { drawing: draw(text, { parse, render }, { limits, bare }) };
}
