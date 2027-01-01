'use client';

import { CodeBlock } from '@nodaic/ui';
import { late, useLayoutEffect, useScrollStop } from '@nodaic/ui/internal';
import { useMemo, useRef, type ReactElement } from 'react';
import type { MarkdownCodeBlockProps } from './markdown-rules.tsx';
import { languageOf } from './markdown-shape.ts';

const colors = late(() => import('./markdown-colors.ts'));
const formulas = late(() => import('./markdown-formula.ts'));

/** With more letters, the colors would stop the page for a moment. */
const mostLetters = 100_000;

/** A block of code. It gets its colors when it is complete, so that each new line costs only its own words. */
export function MarkdownCode({ text, language, growing }: MarkdownCodeBlockProps): ReactElement {
  const wanted = !growing && language !== '' && text.length <= mostLetters;
  const loaded = colors.use(wanted);
  const lines = useMemo(() => loaded?.colorsOf(text, languageOf(language)), [loaded, text, language]);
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
  const Box = block ? 'div' : 'span';
  if (loaded && !display) return <Drawn key="drawn" draw={loaded.drawFormula} text={text} />;
  return (
    <Box key="block" className="nd-markdown-math nd">
      {loaded ? (
        // With a new text it is a new element, so its stop for the Tab key is the one of the new formula.
        <Drawn key={text} draw={loaded.drawFormula} text={text} display />
      ) : (
        <code className="nd-code nd">{text}</code>
      )}
    </Box>
  );
}

const noBox = { current: null };

/** The code of the formula makes the content of this element, so React must not know it. */
function Drawn({
  draw,
  text,
  display = false,
}: {
  draw: (place: HTMLElement, formula: string, display: boolean) => void;
  text: string;
  display?: boolean;
}): ReactElement {
  const place = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    if (place.current) draw(place.current, text, display);
  }, [draw, text, display]);
  useScrollStop(display ? place : noBox);
  return <span ref={place} className={display ? 'nd-markdown-wide nd' : 'nd-markdown-math nd'} />;
}
