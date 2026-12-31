'use client';

import { CodeBlock } from '@nodaic/ui';
import { useLayoutEffect } from '@nodaic/ui/internal';
import { useMemo, useRef, type ReactElement } from 'react';
import { late } from './late.ts';
import type { MarkdownCodeBlockProps } from './markdown-rules.tsx';

const colors = late(() => import('./markdown-colors.ts'));
const formulas = late(() => import('./markdown-formula.ts'));

/** With more letters, the colors would stop the page for a moment. */
const mostLetters = 100_000;

/** A block of code. It gets its colors when it is complete, so that each new line costs only its own words. */
export function MarkdownCode({ text, language, growing }: MarkdownCodeBlockProps): ReactElement {
  const wanted = !growing && language !== '' && text.length <= mostLetters;
  const loaded = colors.use(wanted);
  const lines = useMemo(() => loaded?.colorsOf(text, language), [loaded, text, language]);
  return (
    <CodeBlock
      {...(language ? { title: language } : { label: undefined })}
      translate="no"
      code={lines ?? text}
      wrap="anywhere"
      height="medium"
      follow={growing}
      fit
    />
  );
}

interface FormulaProps {
  text: string;
  display: boolean;
  /** A block of its own, and not in a line of text */
  block?: boolean;
  growing?: boolean;
}

/** A formula. Until its code is here, and while it grows, it is its source. */
export function MarkdownFormula({
  text,
  display,
  block = false,
  growing = false,
}: FormulaProps): ReactElement {
  const loaded = formulas.use(!growing);
  const place = useRef<HTMLDivElement & HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (loaded && place.current) loaded.drawFormula(place.current, text, display);
  }, [loaded, text, display]);
  const Box = block ? 'div' : 'span';
  // The code of the formula makes the content of the second element, so React must not know it.
  return loaded ? (
    <Box key="drawn" ref={place} className="nd-markdown-math nd" />
  ) : (
    <Box key="source" className="nd-markdown-math nd">
      <code className="nd-code nd">{text}</code>
    </Box>
  );
}
