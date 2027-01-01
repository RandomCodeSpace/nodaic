'use client';

import { useRef, type ForwardedRef, type ReactElement } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export interface FoldProps extends NativeProps<'div'> {
  open: boolean;
  /** Runs after the content is closed. */
  onClosed?: () => void;
  /** Keeps the closed content in the page, for example to keep what the user wrote in it. */
  keepContent?: boolean;
}

/**
 * Content that a control of the application opens and closes. Give the control `aria-expanded`, and the `id` of this part
 * in `aria-controls`. For a line with an arrow, use `Disclosure`.
 */
export const Fold = withRef(function Fold(
  { open, onClosed, keepContent = false, className, children, ...rest }: FoldProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement | null {
  const own = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(own, ref);
  const wasOpen = useRef(open);
  useLayoutEffect(() => {
    // React 18 does not know the property.
    if (own.current) own.current.inert = !open;
    if (wasOpen.current === open) return;
    wasOpen.current = open;
    if (!open) onClosed?.();
  });
  if (!open && !keepContent) return null;
  return (
    <div {...rest} ref={joined} hidden={!open} className={cx('nd-fold', className)}>
      {children}
    </div>
  );
});
