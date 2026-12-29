'use client';

import { createContext, useContext, useEffect, useRef, type ForwardedRef, type ReactElement } from 'react';
import { cx } from './cx.ts';
import type { NativeProps } from './native-props.ts';
import { useJoinedRef } from './use-joined-ref.ts';
import { withRef } from './with-ref.ts';

export interface ProseProps extends NativeProps<'div'> {
  /** `large` is for texts that people read for a long time, for example the answers of an assistant. */
  size?: 'medium' | 'large';
  /** Less space, and titles at the size of the text, for example for an answer in a conversation. */
  compact?: boolean;
  /** Smaller and dim, also the titles, for example for the thoughts of an assistant. */
  quiet?: boolean;
}

/** True in a `Prose`. A second one in a component of the first needs its own mark. */
const InProse = createContext(false);

/** Gives a long text its styles: plain HTML, for example from Markdown. */
export const Prose = withRef(function Prose(
  { size = 'medium', compact = false, quiet = false, className, ...rest }: ProseProps,
  ref: ForwardedRef<HTMLDivElement>,
): ReactElement {
  const inner = useContext(InProse);
  return (
    <InProse.Provider value={true}>
      <div
        {...rest}
        ref={ref}
        className={cx(compact ? 'nd-prose nd-flow' : 'nd-prose', className)}
        data-size={size === 'large' ? 'large' : undefined}
        data-compact={compact ? '' : undefined}
        data-quiet={quiet ? '' : undefined}
        data-inner={inner ? '' : undefined}
      />
    </InProse.Provider>
  );
});

/** One observer for all tables of a page. */
let observer: ResizeObserver | undefined;

/** The keyboard needs a tab stop to scroll. A table that has room has none. */
function measure(box: Element): void {
  if (!(box instanceof HTMLElement)) return;
  if (box.scrollWidth > box.clientWidth) box.tabIndex = 0;
  else box.removeAttribute('tabindex');
}

function watch(box: Element): () => void {
  observer ??= new ResizeObserver((entries) => {
    for (const { target } of entries) measure(target.closest('.nd-prose-table') ?? target);
  });
  const table = box.querySelector('table');
  observer.observe(box);
  if (table) observer.observe(table);
  return () => {
    observer?.unobserve(box);
    if (table) observer?.unobserve(table);
  };
}

/**
 * A table in `Prose` that also scrolls with the keyboard. Use it for the element `table` if a library makes React
 * elements from your Markdown. Its children are the parts of a table.
 */
export const ProseTable = withRef(function ProseTable(
  { className, ...rest }: NativeProps<'table'>,
  ref: ForwardedRef<HTMLTableElement>,
): ReactElement {
  const table = useRef<HTMLTableElement>(null);
  const joined = useJoinedRef(table, ref);
  useEffect(() => (table.current?.parentElement ? watch(table.current.parentElement) : undefined), []);
  return (
    <div className="nd-prose-table nd">
      <table {...rest} ref={joined} className={className} />
    </div>
  );
});
