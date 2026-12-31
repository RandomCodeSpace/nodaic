'use client';

import { createContext, useContext, type ComponentType, type ReactElement, type ReactNode } from 'react';
import type { MarkdownForms } from './markdown-forms.ts';
import { LayerHost } from './markdown-layers.tsx';

interface LinkGoal {
  /** Without an address and without `onOpen`, nobody can press it. So a name can have only an icon before it. */
  href?: string;
  /** For a normal press, in the place of the address. A press with Ctrl still opens the address in a new tab. */
  onOpen?: () => void;
}

/** One of the things that a word can mean. */
export interface MarkdownChoice extends LinkGoal {
  /** For example the complete path. */
  label: string;
  icon?: ReactElement;
  /** A second line, which says more. */
  detail?: string;
}

interface LinkLook {
  /** `file` looks as a `FileLink`, and `link` as a link in the text. */
  kind: 'link' | 'file';
  /** In the place of the words of the text */
  label?: string;
  icon?: ReactElement;
  /** A quiet word at the end, for example "merged". */
  detail?: string;
  /** More about it, at the pointer or the focus. A function runs only when the tip opens. */
  tip?: string | (() => ReactNode);
}

/** What an address or a word opens. It is data, and Nodaic draws it. */
export type MarkdownLink = LinkLook &
  (
    | (LinkGoal & { choices?: never; choicesLabel?: never })
    | {
        /** The word can mean each of them, for example three files with the same name. A press opens a list. */
        choices: readonly MarkdownChoice[];
        /** The title of the list, for example "Files with this name" */
        choicesLabel?: string;
        href?: never;
        onOpen?: never;
      }
  );

/** A picture that your application permits. */
export interface MarkdownPicture {
  /** A safe address: the browser loads it. */
  src: string;
  /** It loads only when the person asks for it, for example from a server that you do not know. */
  asks?: boolean;
  /** An address for "Open original" in the window of the picture */
  original?: string;
  /** The size in pixels. With both, its place has its form before it is there. */
  width?: number;
  height?: number;
  /** For a press, in the place of the window */
  onOpen?: () => void;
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

/** One cell of a table: its words, for example for a sort, and what it shows. */
export interface MarkdownCell {
  text: string;
  node: Exclude<ReactNode, boolean | null | undefined>;
}

export interface MarkdownTableProps {
  head: readonly MarkdownCell[];
  /** Each row has as many cells as the head. */
  rows: readonly (readonly MarkdownCell[])[];
  /** What the text says about each column */
  align: readonly ('start' | 'end' | 'center' | undefined)[];
  /** More rows can come. */
  growing: boolean;
}

/** What your application knows about the words of a text. A function that gives nothing leaves them as they are. */
export interface MarkdownRules {
  /** A link of the text. Its address is as the text has it, so it can be unsafe. */
  link?: (address: string, words: string, place: MarkdownPlace) => MarkdownTarget;
  /** Code in a line, for example a path */
  code?: (words: string, place: MarkdownPlace) => MarkdownTarget;
  /** Words in bold */
  bold?: (words: string, place: MarkdownPlace) => MarkdownTarget;
  /** Names in the normal text */
  words?: readonly MarkdownWord[];
  /**
   * A safe address for a picture. Without it, a picture is a link, so that no text can load something from a different
   * server.
   */
  image?: (address: string, alt: string, place: MarkdownPlace) => string | MarkdownPicture | undefined;
  /** Your component for the code blocks of a language, for example `mermaid`. It draws one element. */
  blocks?: Readonly<Record<string, ComponentType<MarkdownCodeBlockProps>>>;
  /** Your component for the tables, in the place of the one of Nodaic. It draws one element. */
  table?: ComponentType<MarkdownTableProps>;
  /** The forms that Nodaic gives to usual lists and results. For the message of a person, take `false`. */
  forms?: MarkdownForms;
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
  return (
    <Rules.Provider value={all}>
      <LayerHost>{children}</LayerHost>
    </Rules.Provider>
  );
}

const joined = new WeakMap<MarkdownRules, WeakMap<MarkdownRules, MarkdownRules>>();

/** The same object for all blocks and for each visit, because a finished block stays only for the same rules. */
function join(page: MarkdownRules, own: MarkdownRules): MarkdownRules {
  // One format can be on many pages, each one with its own rules.
  const pages = joined.get(own) ?? new WeakMap<MarkdownRules, MarkdownRules>();
  joined.set(own, pages);
  const all = pages.get(page) ?? { ...page, ...own };
  pages.set(page, all);
  return all;
}

/** The rules of the page, with the own ones in front of them. */
export function useRules(own?: MarkdownRules): MarkdownRules {
  const page = useContext(Rules);
  return own ? join(page, own) : page;
}
