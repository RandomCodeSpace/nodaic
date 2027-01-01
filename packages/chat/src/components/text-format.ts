import type { ComponentType, ReactNode } from 'react';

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
  /** Draws one block, as exactly one element. `about` is the entry of the conversation that has the text. */
  Block: ComponentType<{ block: TextBlock; about?: unknown }>;
  /** The height that a block can have, without a layout. */
  guess: (block: TextBlock, width: number) => number;
  /** The words of a block as a person sees them, for "Find". Without it, these are the letters of the text. */
  words?: (block: TextBlock) => string;
  /** The block has the element with this id. A link in the text leads to it, also while it is not in the page. */
  has?: (block: TextBlock, id: string) => boolean;
  /**
   * The words of one line, for example with code, bold words and links. It adds no element around them, so it can stand in
   * any part that takes text and links. With `inButton`, a link is only its words, because a button cannot have one in it, and
   * the line is one element, so that the gap of the button does not come between its words.
   */
  line?: (text: string, about?: unknown, inButton?: boolean) => ReactNode;
  /** The words of such a line without its signs, for "Find", a title or a screen reader. */
  lineWords?: (text: string) => string;
}
