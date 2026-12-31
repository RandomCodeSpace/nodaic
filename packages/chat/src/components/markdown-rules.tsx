'use client';

import {
  createContext,
  useContext,
  useMemo,
  type ComponentType,
  type ReactElement,
  type ReactNode,
} from 'react';

/** What an address or a word opens. It is data, and Nodaic draws it. */
export interface MarkdownLink {
  /** `file` looks as a `FileLink`, and `link` as a link in the text. */
  kind: 'link' | 'file';
  /** Without an address and without `onOpen`, nobody can press it. For example, you do not know yet if the file is there. */
  href?: string;
  /** For a normal press, in the place of the address. A press with Ctrl still opens the address in a new tab. */
  onOpen?: () => void;
  /** In the place of the words of the text */
  label?: string;
  icon?: ReactElement;
  /** A quiet word at the end, for example "merged". */
  detail?: string;
}

/** Where the words stand. */
export interface MarkdownPlace {
  /** The entry of the conversation, or what `about` of `Markdown` gives. */
  entry: unknown;
}

/** An answer that can come later, for example because a server must look for the file. Then only this word draws again. */
export interface LinkSource {
  /** `undefined`: nobody knows it yet. `null`: the words open nothing. Give the same object until something changes. */
  read: () => MarkdownLink | null | undefined;
  /** Calls `change` after each new answer. Returns how to stop. */
  watch: (change: () => void) => () => void;
  /**
   * What the words become, if you know it already. A `file` has its box from the start, without a press, so no word around it
   * moves. Without it, the words are plain until the answer is there.
   */
  kind?: 'file' | undefined;
}

/** What a rule gives for some words. With nothing, they stay as they are. */
export type MarkdownTarget = MarkdownLink | LinkSource | undefined;

export interface MarkdownWord {
  /** For example `/!\d+/`. */
  find: RegExp;
  link: (match: RegExpExecArray, place: MarkdownPlace) => MarkdownTarget;
}

export interface MarkdownCodeBlockProps {
  text: string;
  language: string;
  /** The code is not complete yet. */
  growing: boolean;
}

/** What your application knows about the words of a text. A function that gives nothing leaves them as they are. */
export interface MarkdownRules {
  /** A link of the text. Its address is as the text has it, so it can be unsafe. */
  link?: (address: string, words: string, place: MarkdownPlace) => MarkdownTarget;
  /** Code in a line, for example a path */
  code?: (words: string, place: MarkdownPlace) => MarkdownTarget;
  /** Names in the normal text */
  words?: readonly MarkdownWord[];
  /**
   * A safe address for a picture. Without it, a picture is a link, so that no text can load something from a different
   * server.
   */
  image?: (address: string) => string | undefined;
  /** Your component for the code blocks of a language, for example `mermaid`. It draws one element. */
  blocks?: Readonly<Record<string, ComponentType<MarkdownCodeBlockProps>>>;
  /** A new line in the text is a new line on the page, for example in the message of a person. */
  lineBreaks?: boolean;
}

const Rules = createContext<MarkdownRules>({});

export interface MarkdownProviderProps {
  /** Keep it outside of your component or in `useMemo`: with a new object, all texts draw again. */
  rules: MarkdownRules;
  children: ReactNode;
}

/** The rules for all Markdown below it. */
export function MarkdownProvider({ rules, children }: MarkdownProviderProps): ReactElement {
  const all = useRules(rules);
  return <Rules.Provider value={all}>{children}</Rules.Provider>;
}

/** The rules of the page, with the own ones in front of them. */
export function useRules(own?: MarkdownRules): MarkdownRules {
  const page = useContext(Rules);
  return useMemo(() => (own ? { ...page, ...own } : page), [page, own]);
}
