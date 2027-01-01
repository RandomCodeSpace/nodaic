'use client';

import { useEffect, useRef, useState, type ForwardedRef, type ReactElement, type ReactNode } from 'react';
import { focusIsNowhere, isUsable, useInert } from './alone.ts';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { Spinner } from './spinner.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { useLayoutEffect } from './use-layout-effect.ts';
import { withRef } from './with-ref.ts';
import { useWords } from './words.tsx';

export interface VeilProps extends NativeProps<'div'> {
  /** New content comes. The old one stays visible, and nobody can use it. */
  loading: boolean;
  /** What the person waits for, for a screen reader. Without it, it is "Loading…". */
  label?: string;
  children: ReactNode;
}

/** The part holds the focus while its content cannot have it. A press on its text must not do that. */
function hold(part: HTMLElement | null): void {
  if (!part) return;
  part.tabIndex = -1;
  part.addEventListener('blur', () => part.removeAttribute('tabindex'), { once: true });
  part.focus({ preventScroll: true });
}

/** A short wait shows nothing. */
const delay = 300;

/**
 * Lies over a part that loads again. The old content stays in its place and becomes dim, so nothing jumps. For a part that
 * has no content yet, use `Skeleton`.
 */
export const Veil = withRef(function Veil(
  { loading, label, className, children, ...rest }: VeilProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const words = useWords();
  const root = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const joined = useJoinedRef(root, ref);
  const [late, setLate] = useState(false);
  const shown = loading && late;
  const text = label ?? words.loading;

  /** What had the focus in the content. */
  const last = useRef<HTMLElement | null>(null);
  // It comes before `useInert`, which takes the focus away.
  useLayoutEffect(() => {
    const { activeElement: active } = document;
    if (loading) {
      if (!(active instanceof HTMLElement) || !content.current?.contains(active)) return;
      last.current = active;
      hold(root.current);
      return;
    }
    const before = last.current;
    last.current = null;
    // The person can be at a different place now.
    if (!before || (active !== root.current && !focusIsNowhere())) return;
    // The new content can have a new element for the same thing.
    const again = before.id ? document.getElementById(before.id) : null;
    const target = [before, again].find((element) => isUsable(element));
    if (target) target.focus({ preventScroll: true });
    else if (active !== root.current) hold(root.current);
  }, [loading]);
  // The part is hidden, and it takes no focus when it shows again.
  useLayoutEffect(
    () => () => {
      last.current = null;
    },
    [],
  );
  useInert(content, loading);

  useEffect(() => {
    if (!loading) return undefined;
    const timer = setTimeout(() => setLate(true), delay);
    return () => {
      clearTimeout(timer);
      setLate(false);
    };
  }, [loading]);

  return (
    <div
      {...rest}
      {...(loading ? { role: 'group', 'aria-label': text } : undefined)}
      ref={joined}
      className={cx('nd-veil', className)}
      data-loading={loading ? '' : undefined}
      data-late={shown ? '' : undefined}
    >
      <div ref={content} className="nd-veil-content nd" aria-busy={loading || undefined}>
        {children}
      </div>
      {shown ? (
        <div className="nd-veil-cover nd">
          <span className="nd-veil-mark nd">
            <Spinner />
          </span>
        </div>
      ) : null}
      <output className="nd-hidden nd">{shown ? text : null}</output>
    </div>
  );
});
