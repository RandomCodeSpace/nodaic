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

export interface MarkdownWord {
  /** For example `/!\d+/`. */
  find: RegExp;
  link: (match: RegExpExecArray) => MarkdownLink | undefined;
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
  link?: (address: string, words: string) => MarkdownLink | undefined;
  /** Code in a line, for example a path */
  code?: (words: string) => MarkdownLink | undefined;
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
