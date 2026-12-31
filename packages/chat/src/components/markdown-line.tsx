'use client';

import { useWords } from '@nodaic/ui/internal';
import { memo, useMemo, type ComponentType, type ReactElement } from 'react';
import { drawLine } from './markdown-block.tsx';
import { useRules, type MarkdownRules } from './markdown-rules.tsx';
import { wordsIn } from './markdown-seen.ts';
import { lineOf } from './markdown-tree.ts';
import { useMarkdownWords } from './markdown-words.tsx';

interface LineProps {
  text: string;
  about?: unknown;
  /** Nothing in it opens something. */
  inButton?: boolean | undefined;
}

/** The words of a line without the signs, as a person sees them. */
export const lineWords = (text: string): string => lineOf(text).map(wordsIn).join('');

/** Makes the component for the words of one line. It has no element of its own. */
export function lineWith(own?: MarkdownRules): ComponentType<LineProps> {
  return memo(function MarkdownLine({ text, about, inButton = false }: LineProps): ReactElement {
    const rules = useRules(own);
    const words = useMarkdownWords();
    const { locale } = useWords();
    const nodes = useMemo(() => lineOf(text), [text]);
    return <>{drawLine(nodes, { rules, words, locale, entry: about }, inButton)}</>;
  });
}
