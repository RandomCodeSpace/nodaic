import type { GraphWords } from '../words.ts';

/**
 * `syntax`: the text is wrong. `limit`: the diagram is too large. `time`: it needs too long. `code`: the code for this
 * kind did not load.
 */
export type MermaidFaultKind = 'syntax' | 'limit' | 'time' | 'code';

export interface MermaidFault {
  kind: MermaidFaultKind;
  /** What is wrong, in one line with 200 characters or less. */
  message: string;
  /** The line in the text, from 1. */
  line: number | undefined;
}

/** How large a diagram can be. */
export interface MermaidLimits {
  /** The number of characters. The most is 100,000. */
  text?: number;
  /** The number of connections. The most is 1,000. */
  edges?: number;
}

export const most = { text: 100_000, edges: 1000 } as const;
/** The longest time for one drawing, in milliseconds. */
export const longest = 10_000;

const least = (value: number | undefined, limit: number): number =>
  value !== undefined && value >= 0 ? Math.min(value, limit) : limit;

/** An application can only make a limit smaller. */
export function limitsOf(own: MermaidLimits | undefined): Required<MermaidLimits> {
  return { text: least(own?.text, most.text), edges: least(own?.edges, most.edges) };
}

/** A fault that has its own words, so that an application can translate it. */
export class DiagramError extends Error {
  readonly kind: MermaidFaultKind;
  readonly say: (words: GraphWords) => string;

  constructor(kind: MermaidFaultKind, say: (words: GraphWords) => string) {
    super(kind);
    this.kind = kind;
    this.say = say;
  }
}

/** The reason in one line. The library writes the line of the fault below it, with a mark for the place. */
export function faultOf(error: unknown, words: GraphWords): MermaidFault {
  if (error instanceof DiagramError)
    return { kind: error.kind, message: error.say(words).slice(0, 200), line: undefined };
  const { message, line, code }: { message: string; line?: unknown; code?: unknown } =
    error instanceof Error ? error : new Error(String(error));
  const lines = message
    .split('\n')
    .map((part) => part.trim())
    .filter((part) => part !== '' && !/^[-.]*\^$/.test(part));
  const text = lines.join(' ').replaceAll(/\s+/g, ' ');
  return {
    kind: code === 'limit' ? 'limit' : 'syntax',
    message: text.length > 200 ? `${text.slice(0, 199)}…` : text,
    line: typeof line === 'number' && line > 0 ? line : undefined,
  };
}
