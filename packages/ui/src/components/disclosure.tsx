'use client';

import { useReducer, useRef, useState, type ReactElement, type ReactNode, type ForwardedRef } from 'react';
import { useLayoutEffect } from './use-layout-effect.ts';
import type { Openable, Title } from './closed-types.ts';
import { cx } from './cx.ts';
import { ChevronRightIcon } from './icons.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

interface DisclosureBase<Summary extends ReactNode = ReactNode> extends NativeProps<'details'> {
  /** The line that the user presses. */
  summary: Title<Summary>;
  /** A fact at the end of the line, for example a number or a size. */
  end?: ReactNode;
  /** Disclosures with the same name have only one open part. */
  name?: string;
}

export type DisclosureProps<Summary extends ReactNode = ReactNode> = DisclosureBase<Summary> & Openable;

/** Chrome 120, Safari 17.2 and Firefox 130 close the others of a name themselves. */
function closeOthers(element: HTMLDetailsElement, name: string): void {
  if ('name' in HTMLDetailsElement.prototype) return;
  const group = element.ownerDocument.querySelectorAll<HTMLDetailsElement>(
    `details[name="${CSS.escape(name)}"][open]`,
  );
  for (const other of group) if (other !== element) other.open = false;
}

/** A part that opens and closes. It is the `details` element, so it works before the script. */
export const Disclosure = withRef(function Disclosure<Summary extends ReactNode>(
  {
    summary,
    end,
    open,
    defaultOpen = false,
    onOpenChange,
    onToggle,
    className,
    children,
    ...rest
  }: DisclosureProps<Summary>,
  ref: ForwardedRef<HTMLDetailsElement>,
): ReactElement {
  const own = useRef<HTMLDetailsElement>(null);
  const [initial] = useState(defaultOpen);
  // What the application knows. The browser also reports a part that starts open.
  const known = useRef(defaultOpen);
  const [, again] = useReducer((count: number) => count + 1, 0);
  const joinedRef = useJoinedRef(own, ref);
  // The browser changes the element itself, so put the value of the application back.
  useLayoutEffect(() => {
    if (open !== undefined && own.current && own.current.open !== open) own.current.open = open;
  });
  return (
    <details
      {...rest}
      ref={joinedRef}
      open={open ?? initial}
      onToggle={(event) => {
        onToggle?.(event);
        const next = event.currentTarget.open;
        if (next && rest.name) closeOthers(event.currentTarget, rest.name);
        if (next === (open ?? known.current)) return;
        known.current = next;
        onOpenChange?.(next);
        again();
      }}
      className={cx('nd-disclosure', className)}
    >
      <summary className="nd-part nd">
        <ChevronRightIcon />
        <span className="nd-part nd">{summary}</span>
        {end === undefined ? null : (
          <>
            {' '}
            <span className="nd-disclosure-end nd">{end}</span>
          </>
        )}
      </summary>
      <div className="nd-disclosure-body nd-flow nd">{children}</div>
    </details>
  );
});
