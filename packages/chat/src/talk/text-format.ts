import type { ComponentType } from 'react';

/** A part of a text that draws the same alone as in the complete text. It stays the same object until it changes. */
export interface TextBlock {
  readonly text: string;
}

export interface TextCut {
  readonly blocks: readonly TextBlock[];
}

/** How the words of an answer get their form, for example `markdown` of `@nodaic/chat/markdown`. */
export interface TextFormat {
  /** With the last cut of the same text, only the new end costs time. */
  cut: (text: string, growing: boolean, last?: TextCut) => TextCut;
  /** Draws one block, as exactly one element. */
  Block: ComponentType<{ block: TextBlock }>;
  /** The words of a block as a person sees them, for "Find". Without it, the text counts with its signs. */
  words?: (block: TextBlock) => string;
  /** The height that a block can have, without a layout. */
  guess: (block: TextBlock, width: number) => number;
}
