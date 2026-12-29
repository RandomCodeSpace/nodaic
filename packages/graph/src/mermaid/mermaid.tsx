'use client';

import { cx, withRef } from '@nodaic/ui/internal';
import { useEffect, useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { GraphPicture } from '../picture.tsx';
import { useGraphWords } from '../translation.tsx';
import { DrawingFigure } from './figure.tsx';
import type { Loaded } from './load.ts';
import type { MermaidPictureProps } from './picture.tsx';

export interface MermaidFault {
  /** What is wrong, in English, with the line. */
  message: string;
  /** The line in the text, from 1. */
  line: number | undefined;
}

export interface MermaidProps extends MermaidPictureProps {
  /** Runs if the text is not a correct diagram. The part shows the text then. */
  onFault?: (fault: MermaidFault) => void;
}

/**
 * A Mermaid diagram from a text that can change, for example an answer that grows. It loads only the code
 * for this kind of diagram. Until then, and if the text is wrong, it shows the text.
 */
export const Mermaid = withRef(function Mermaid(
  { text, label, words: own, onFault, ...rest }: MermaidProps,
  ref: ForwardedRef<HTMLElement>,
): ReactElement {
  const words = { ...useGraphWords(), ...own };
  const [last, setLast] = useState<{ text: string; loaded: Loaded } | null>(null);
  const report = useRef(onFault);
  useEffect(() => {
    report.current = onFault;
  });
  useEffect(() => {
    let active = true;
    const run = async (): Promise<void> => {
      try {
        const { load } = await import('./load.ts');
        const loaded = await load(text);
        if (active) setLast({ text, loaded });
      } catch (error) {
        if (!active) return;
        const line = error instanceof Error && 'line' in error ? Number(error.line) : 0;
        report.current?.({
          message: error instanceof Error ? error.message : String(error),
          line: line > 0 ? line : undefined,
        });
      }
    };
    void run();
    return () => {
      active = false;
    };
  }, [text]);

  // A text that grows is often wrong in its last line. The last good diagram stays then.
  const loaded = last && text.startsWith(last.text) ? last.loaded : undefined;
  if (loaded && 'drawing' in loaded) {
    const { drawing } = loaded;
    return (
      <DrawingFigure
        {...rest}
        figure={ref}
        drawing={drawing}
        text={text}
        label={label ?? drawing.label ?? words.diagram}
      />
    );
  }
  if (loaded) {
    const { label: title, description: _, ...graph } = loaded.chart;
    return (
      <GraphPicture {...rest} ref={ref} {...graph} label={label ?? title ?? words.diagram} words={words} />
    );
  }
  return (
    <figure {...rest} ref={ref} className={cx('nd-mermaid nd-diagram', rest.className)}>
      <pre className="nd-mermaid-text nd">
        <code>{text}</code>
      </pre>
    </figure>
  );
});
