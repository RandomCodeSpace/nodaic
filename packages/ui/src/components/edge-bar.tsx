'use client';

import { useRef, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useEdge, type EdgeBoxes, type EdgeSide } from './use-edge.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export interface EdgeBarProps extends NativeProps<'div'> {
  /** `top` is a head, and `bottom` is a foot. Put a head before the content in the box that scrolls, and a foot after it. */
  side: EdgeSide;
  /**
   * The box that scrolls, if the bar stands beside it and not in it. With more than one, the edge comes above each
   * of them that has content behind the bar.
   */
  of?: EdgeBoxes;
}

/**
 * A head or a foot that stays while the content of its box scrolls. It has no line. A soft edge shows only while content
 * is behind it.
 */
export const EdgeBar = withRef(function EdgeBar(
  { side, of, className, ...rest }: EdgeBarProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const bar = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(bar, ref);
  // A value that does not exist, from JavaScript, gives a head.
  const at: EdgeSide = side === 'bottom' ? 'bottom' : 'top';
  useEdge(bar, { side: at, of, room: true });
  return (
    <div
      {...rest}
      ref={joined}
      className={cx(of ? 'nd-edge nd-edge-bar' : 'nd-edge nd-edge-stick nd-edge-bar', className)}
      data-side={at === 'bottom' ? at : undefined}
    />
  );
});
