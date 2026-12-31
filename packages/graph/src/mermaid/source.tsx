import type { ReactElement, ReactNode } from 'react';
import { useScrollMark } from '@nodaic/ui/internal';
import type { GraphWords } from '../words.ts';
import type { MermaidFault } from './fault.ts';

/** The place of a drawing that comes. It is empty, or has what the application gives. */
export function Place({ height, children }: { height: number; children: ReactNode }): ReactElement {
  return (
    <div className="nd-mermaid-place nd">
      <svg className="nd-mermaid-space nd" width="1" height={height} aria-hidden="true" />
      {children ? <div className="nd-mermaid-fallback nd">{children}</div> : null}
    </div>
  );
}

export interface SourceProps {
  text: string;
  fault?: MermaidFault | undefined;
  words: GraphWords;
}

/** The text of a diagram: while it grows, if it is wrong, or if somebody wants to read it. */
export function Source({ text, fault, words }: SourceProps): ReactElement {
  useScrollMark();
  return (
    <div className="nd-mermaid-source nd">
      {fault ? <p className="nd-mermaid-fault nd">{words.notDrawn(fault.message)}</p> : null}
      <pre
        className="nd-mermaid-text nd"
        dir="ltr"
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- only `pre` keeps the spaces, and a name needs a role
        role="group"
        aria-label={words.source}
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a long text scrolls, also from the keyboard
        tabIndex={0}
      >
        <code className="nd-part nd">{text}</code>
      </pre>
    </div>
  );
}
