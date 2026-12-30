import type { ReactNode } from 'react';
import type { Tone } from './tone.ts';

/** What a part of the code is. The look has a color for each. */
export type CodeKind =
  | 'comment'
  | 'keyword'
  | 'string'
  | 'number'
  /** A type or a function */
  | 'name'
  | 'heading'
  | 'added'
  | 'removed';

export type CodeToken = { text: string } & (
  | { tone?: Tone; kind?: never }
  /** What your highlighter found. */
  | { kind?: CodeKind; tone?: never }
);

/** A part of a line with its color. The element around all lines has the class `nd-code-tokens`. */
export function drawToken({ text, tone, kind }: CodeToken, key: number): ReactNode {
  if (tone === undefined && kind === undefined) return text;
  return (
    <span key={key} data-tone={tone} data-kind={kind}>
      {text}
    </span>
  );
}
