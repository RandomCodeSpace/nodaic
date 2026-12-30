import { cx } from '@nodaic/ui/internal';
import type { ForwardedRef, ReactElement } from 'react';
import { fitsColumn, readable, windowOf, type Room } from '../geometry.ts';
import { Paper } from '../paper.tsx';
import type { Drawing } from './draw.ts';
import type { NativeProps } from '@nodaic/ui';

interface DrawingContentProps {
  drawing: Drawing;
  /** What a screen reader reads if the diagram has no description: its text. */
  text: string;
  label: string;
  /** The complete drawing is in its place. It does not scroll. */
  fit?: boolean;
  /** The place in a text. What has no space in it is outside of the window. */
  room?: Room | undefined;
}

/** What is in the figure. A person can always read it, so a wide one moves with a finger or a wheel. */
export function DrawingContent({
  drawing,
  text,
  label,
  fit = false,
  room,
}: DrawingContentProps): ReactElement {
  const { kind, width, height, content, hasLinks, description } = drawing;
  const shown = room && windowOf({ x: 0, y: 0, width, height }, room);
  return (
    <>
      <Paper width={width} label={label} fit={fit}>
        <svg
          className="nd-graph-space nd"
          width={Math.round(width * readable)}
          height={Math.round(height * readable)}
          data-small={fitsColumn(width) || undefined}
          aria-hidden="true"
        />
        <svg
          className="nd-mermaid-drawing nd"
          data-kind={kind}
          // A picture hides its links from a screen reader.
          role={hasLinks ? 'group' : 'img'}
          aria-label={label}
          width={shown?.width ?? width}
          height={shown?.height ?? height}
          viewBox={shown?.viewBox ?? `0 0 ${String(width)} ${String(height)}`}
        >
          {content}
        </svg>
      </Paper>
      <figcaption className="nd-hidden nd">{description ?? text}</figcaption>
    </>
  );
}

interface DrawingFigureProps extends DrawingContentProps, Omit<NativeProps<'figure'>, 'children' | 'ref'> {
  /** The ref of the application. */
  figure: ForwardedRef<HTMLElement>;
}

export function DrawingFigure({
  figure,
  drawing,
  text,
  label,
  className,
  ...rest
}: DrawingFigureProps): ReactElement {
  return (
    <figure {...rest} ref={figure} className={cx('nd-graph-picture nd-mermaid nd-diagram', className)}>
      <DrawingContent drawing={drawing} text={text} label={label} />
    </figure>
  );
}
