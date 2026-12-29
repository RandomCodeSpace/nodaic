import { cx } from '@nodaic/ui/internal';
import type { ForwardedRef, ReactElement } from 'react';
import { readable } from '../geometry.ts';
import { scrollable } from '../picture.tsx';
import type { Drawing } from './draw.ts';
import type { NativeProps } from '@nodaic/ui';

interface DrawingFigureProps extends Omit<NativeProps<'figure'>, 'children' | 'ref'> {
  /** The ref of the application. */
  figure: ForwardedRef<HTMLElement>;
  drawing: Drawing;
  /** What a screen reader reads if the diagram has no description: its text. */
  text: string;
  label: string;
}

/** The frame of a diagram. A person can always read it, so a wide one moves with a finger or a wheel. */
export function DrawingFigure({
  figure,
  drawing,
  text,
  label,
  className,
  ...rest
}: DrawingFigureProps): ReactElement {
  const { kind, width, height, content, hasLinks, description } = drawing;
  return (
    <figure {...rest} ref={figure} className={cx('nd-graph-picture nd-mermaid nd-diagram', className)}>
      <div className="nd-graph-paper nd" {...scrollable(width, label)}>
        <svg
          className="nd-graph-space nd"
          width={Math.round(width * readable)}
          height={Math.round(height * readable)}
          aria-hidden="true"
        />
        <svg
          className="nd-mermaid-drawing nd"
          data-kind={kind}
          // A picture hides its links from a screen reader.
          role={hasLinks ? 'group' : 'img'}
          aria-label={label}
          width={width}
          height={height}
          viewBox={`0 0 ${String(width)} ${String(height)}`}
        >
          {content}
        </svg>
      </div>
      <figcaption className="nd-hidden nd">{description ?? text}</figcaption>
    </figure>
  );
}
