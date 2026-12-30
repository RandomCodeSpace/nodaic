'use client';

import { cx, useJoinedRef, withRef } from '@nodaic/ui/internal';
import { useMemo, useRef, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { useGraphWords } from '../translation.tsx';
import type { GraphSize } from '../types.ts';
import type { MermaidFault, MermaidLimits } from './fault.ts';
import { guessSize } from './guess.ts';
import { kindOf } from './kind.ts';
import { flowHeight, pageHeight } from './plan.ts';
import type { MermaidPictureProps } from './picture.tsx';
import { Picture } from './shown.tsx';
import { Place, Source } from './source.tsx';
import { useDrawing, useFlow, useReserved, useWidth } from './use-drawing.ts';

export interface MermaidProps extends MermaidPictureProps {
  /** More of the text comes, for example in the answer of an assistant. The text shows, and the drawing waits. */
  growing?: boolean;
  /** Smaller limits than 100,000 characters and 1,000 connections. */
  limits?: MermaidLimits;
  /**
   * The height of the place before the drawing comes, in pixels, for example the one from `onDrawn` at the last visit.
   * Without it, the part takes the height from the last time on this page, or a guess from the text.
   */
  height?: number;
  /**
   * Finds the height also while the diagram is far from the view, when the page has nothing to do. Then a fast scroll to
   * it moves nothing, and `onDrawn` runs early.
   */
  ahead?: boolean;
  /** What the place shows until the drawing comes. Without it, the place is empty. */
  fallback?: ReactNode;
  /** Runs when the drawing is in the page, and when its size changes. With `ahead`, it also runs before that. */
  onDrawn?: (size: GraphSize) => void;
  /** Runs if the diagram cannot be drawn. The part also says why, above the text. */
  onFault?: (fault: MermaidFault) => void;
}

/**
 * A Mermaid diagram from a text that nobody checked. It loads only the code for this kind of diagram, and draws when it
 * comes near the view. Until then it keeps the place free.
 */
export const Mermaid = withRef(function Mermaid(
  {
    text,
    label,
    words: own,
    growing = false,
    limits,
    height,
    ahead = false,
    fallback,
    onDrawn,
    onFault,
    className,
    ...rest
  }: MermaidProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const near = useGraphWords();
  const words = useMemo(() => ({ ...near, ...own }), [near, own]);
  const area = useRef<HTMLElement>(null);
  const joined = useJoinedRef(area, ref);
  const {
    loaded,
    fault,
    near: isNear,
    limits: allowed,
    fail,
  } = useDrawing(area, {
    where: 'page',
    text,
    growing,
    limits,
    words,
    onFault,
  });
  const width = useWidth(area, 'page');
  const shown = useFlow(area, loaded, width, { isPage: true });
  const isReady = loaded !== undefined && ('drawing' in loaded || shown !== undefined);
  const reserved = useReserved(area, {
    where: 'page',
    viewFor: () => 'page',
    text,
    isDrawn: isReady,
    first: height,
    onDrawn,
    ahead:
      ahead && !isNear && !growing && !loaded && !fault ? { limits: allowed, bare: false, fail } : undefined,
    guess: (room) =>
      kindOf(text) === 'flowchart'
        ? flowHeight(guessSize(text), guessSize(text, true), room, true)
        : pageHeight(guessSize(text), room),
  });

  return (
    <figure
      {...rest}
      ref={joined}
      className={cx(`nd-mermaid nd-diagram${isReady ? ' nd-graph-picture' : ''}`, className)}
      aria-busy={(!isReady && !fault && !growing) || undefined}
    >
      {fault || growing ? (
        <Source text={text} fault={fault} words={words} />
      ) : isReady ? (
        <Picture loaded={loaded} flow={shown?.chart} text={text} label={label} words={words} />
      ) : (
        <Place height={reserved.height}>{fallback}</Place>
      )}
    </figure>
  );
});
