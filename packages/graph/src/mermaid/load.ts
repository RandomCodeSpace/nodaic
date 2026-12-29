import { detectType, load as loadKind, parse, render } from 'pele/lazy';
import { draw, type Drawing } from './draw.ts';
import type { Flowchart } from './flowchart.ts';

export type Loaded = { chart: Flowchart } | { drawing: Drawing };

/** Loads the code for this kind of diagram, and draws it. */
export async function load(text: string): Promise<Loaded> {
  const kind = detectType(text);
  if (kind === 'flowchart') {
    const { readFlowchart } = await import('./flowchart.ts');
    return { chart: readFlowchart(text) };
  }
  await loadKind(kind);
  return { drawing: draw(text, { parse, render }) };
}
