'use client';

import {
  useLayoutEffect,
  useReducer,
  useRef,
  useState,
  type ReactElement,
  type ReactNode,
  type ForwardedRef,
} from 'react';
import { cx } from './cx.ts';
import { ChevronRightIcon } from './icons.tsx';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';
import type { NativeProps } from './native-props.ts';

export interface DisclosureProps extends NativeProps<'details'> {
  /** The line that the user presses. */
  summary: ReactNode;
  /** Disclosures with the same name have only one open part. */
  name?: string;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

/** Chrome 120, Safari 17.2 and Firefox 130 close the others of a name themselves. */
function closeOthers(element: HTMLDetailsElement, name: string): void {
  if ('name' in HTMLDetailsElement.prototype) return;
  const group = element.ownerDocument.querySelectorAll<HTMLDetailsElement>(
    `details[name="${CSS.escape(name)}"][open]`,
  );
  for (const other of group) if (other !== element) other.open = false;
}

/** A part that opens and closes. It is the `details` element, so it works before the script. */
export const Disclosure = withRef(function Disclosure(
  {
    summary,
    open,
    defaultOpen = false,
    onOpenChange,
    onToggle,
    className,
    children,
    ...rest
  }: DisclosureProps,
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
      <summary className="nd-part">
        <ChevronRightIcon />
        <span className="nd-part">{summary}</span>
      </summary>
      <div className="nd-disclosure-body">{children}</div>
    </details>
  );
});
