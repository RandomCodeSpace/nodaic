'use client';

import type { ForwardedRef, ReactElement } from 'react';
import type { Name } from './closed-types.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { oneOf } from './one-of.ts';
import { ResizeLine } from './resize-line.tsx';
import { clamp } from './step.ts';
import { withRef } from './with-ref.ts';

export interface ResizeHandleProps<Label extends string = string> extends Omit<
  NativeProps<'div'>,
  'children' | 'role' | 'tabIndex' | 'onKeyDown' | 'onPointerDown' | 'onMouseDown' | 'onDoubleClick'
> {
  /** The name of the part that gets the size. */
  label: Name<Label>;
  /** The size in pixels. */
  value: number;
  /** Gets whole pixels: one time at the end of a drag, and for each key. */
  onValueChange: (value: number) => void;
  min: number;
  max: number;
  /** The size that Enter and a double press bring back. */
  normal: number;
  /** The side of the part where the line is. */
  edge?: 'start' | 'end' | 'top' | 'bottom';
  /** The id of the part. */
  controls?: string;
}

/**
 * The line of a `Workspace`, for a layout of your own: the user moves the edge of a part with the pointer or the keys. Put it in
 * the part, which needs `position: relative`. In a drag only the line moves.
 */
export const ResizeHandle = withRef(function ResizeHandle<Label extends string>(
  {
    label,
    value,
    onValueChange,
    min,
    max,
    normal,
    edge = 'end',
    controls,
    className,
    ...rest
  }: ResizeHandleProps<Label>,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const range = { size: Math.round(clamp(value, min, max)), min, max };
  const change = (size: number): void => {
    if (size !== value) onValueChange?.(size);
  };
  return (
    <ResizeLine
      own={rest}
      outer={ref}
      label={label}
      controls={controls}
      edge={oneOf(edge, ['start', 'end', 'top', 'bottom'], 'end')}
      mode="line"
      className={cx('nd-handle-at', className)}
      initial={range}
      read={() => range}
      show={nothing}
      commit={(size) => change(Math.round(size))}
      reset={() => change(normal)}
    />
  );
});

const nothing = (): void => undefined;
