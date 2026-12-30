import { detectType, load as loadKind, parse, render, type DiagramType } from 'pele/lazy';
import { arrange } from './arrange.ts';
import { draw, type Drawing } from './draw.ts';
import { DiagramError, type MermaidLimits } from './fault.ts';
import { withRepairs } from './repair.ts';
import type { Flowchart } from './flowchart.ts';

/** A flowchart, and the same one from top to bottom for a narrow place. */
export interface LoadedFlow {
  chart: Flowchart;
  /** `null` if it is not possible, and `undefined` until somebody needs it. */
  turned: Flowchart | null | undefined;
  /** Makes `turned`. */
  turn: () => Promise<void>;
}

export type Loaded = LoadedFlow | { drawing: Drawing };

/** The code of this kind did not come. It is not a mistake in the text. */
async function code<Result>(work: Promise<Result>): Promise<Result> {
  try {
    return await work;
  } catch {
    throw new DiagramError('code', (words) => words.notLoaded);
  }
}

/** The kind of the text. The text can have the marks of a code block around it. */
export const kindIn = (text: string): DiagramType =>
  withRepairs(text, (source) => {
    const found = detectType(source);
    if (found === null) throw new DiagramError('syntax', (words) => words.noDiagram);
    return found;
  });

export interface LoadOptions {
  limits: Required<MermaidLimits>;
  /** The part shows the title above the drawing. */
  bare: boolean;
  /** The place is too narrow for this flowchart, so it needs the one that goes down too. */
  needsTurn: (chart: Flowchart) => boolean;
}

/** Loads the code for this kind of diagram, and draws it. */
export async function load(text: string, { limits, bare, needsTurn }: LoadOptions): Promise<Loaded> {
  if (text.length > limits.text) throw new DiagramError('limit', (words) => words.tooLong(limits.text));
  const kind = kindIn(text);
  if (kind === 'flowchart') {
    const { parseFlowchart, readingJob, turnedItems, withPlaces } = await code(import('./flowchart.ts'));
    const items = parseFlowchart(text, limits);
    const chart = withPlaces(items, items.direction, await arrange(readingJob(items)));
    let work: Promise<void> | undefined;
    const turn = async (): Promise<void> => {
      const other = turnedItems(items);
      try {
        flow.turned = withPlaces(other, other.direction, await arrange(readingJob(other)));
      } catch {
        // The direction of the author is always there.
        flow.turned = null;
      }
    };
    const flow: LoadedFlow = {
      chart,
      turned: undefined,
      turn: () => (work ??= turn()),
    };
    // Both are there before the first one shows, so nothing changes in front of the person.
    if (needsTurn(chart)) await flow.turn();
    return flow;
  }
  await code(loadKind(kind));
  return { drawing: draw(text, { parse, render }, { limits, bare }) };
}
