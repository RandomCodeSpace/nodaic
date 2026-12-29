'use client';

import { useRef, useState, type ForwardedRef, type ReactElement } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export interface FoldProps extends NativeProps<'div'> {
  open: boolean;
  /** Runs after the content faded away. */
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
  const [shown, setShown] = useState(open);
  const own = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(own, ref);
  const closed = useRef(onClosed);
  if (open && !shown) setShown(true);
  useLayoutEffect(() => {
    closed.current = onClosed;
  });
  useLayoutEffect(() => {
    const element = own.current;
    // React 18 does not know the property.
    if (element) element.inert = !open;
    if (open || !shown || !element) return undefined;
    let live = true;
    const end = (): void => {
      if (!live) return;
      setShown(false);
      closed.current?.();
    };
    void Promise.allSettled(element.getAnimations().map(({ finished }) => finished)).then(end);
    return () => {
      live = false;
    };
  }, [open, shown]);
  if (!shown && !keepContent) return null;
  return (
    <div
      {...rest}
      ref={joined}
      hidden={!shown}
      className={cx('nd-fold', className)}
      data-closing={shown && !open ? '' : undefined}
    >
      {children}
    </div>
  );
});
